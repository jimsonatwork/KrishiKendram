import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuthorityTier, Prisma, UserRole } from '@prisma/client';
import type { Request } from 'express';

import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PermissionService } from './permission.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RegistryService } from '../registry/registry.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; role: UserRole };
}

@Controller('platform/permissions')
@UseGuards(JwtAuthGuard)
export class PermissionAdminController {
  constructor(
    private readonly permissions: PermissionService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly registry: RegistryService,
  ) {}

  private async assertCanManageMatrix(request: AuthenticatedRequest) {
    const actor = await this.prisma.user.findUnique({
      where: { id: request.user.userId },
      select: { role: true, authorityTier: true, status: true },
    });
    if (!actor || actor.status !== 'ACTIVE' ||
      actor.role !== UserRole.ADMIN && actor.role !== UserRole.SUPER_ADMIN &&
      actor.authorityTier !== AuthorityTier.SYSTEM_GOD) {
      throw new ForbiddenException('Admin, Super Admin, or God Mode authority is required.');
    }
    return actor;
  }

  @Get('access-matrix/settings')
  async getAccessMatrixSettings(@Req() request: AuthenticatedRequest) {
    await this.assertCanManageMatrix(request);
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'platform.accessMatrix.enabled' } });
    return { enabled: setting?.value === true || (typeof setting?.value === 'object' && setting?.value !== null && (setting.value as { enabled?: boolean }).enabled === true) };
  }

  @Patch('access-matrix/settings')
  async setAccessMatrixSettings(@Body() body: { enabled?: boolean; reason?: string }, @Req() request: AuthenticatedRequest) {
    await this.assertCanManageMatrix(request);
    if (typeof body.enabled !== 'boolean') throw new ForbiddenException('A boolean enabled value is required.');
    const reason = body.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new ForbiddenException('A meaningful platform setting reason (8-500 characters) is required.');
    }
    const key = 'platform.accessMatrix.enabled';
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.systemSetting.findUnique({ where: { key } });
      const value = { enabled: body.enabled, reason, changedBy: request.user.userId, changedAt: new Date().toISOString() };
      await tx.systemSetting.upsert({
        where: { key },
        create: { id: 'platform-access-matrix-enabled', key, value, category: 'authorization', label: 'User access matrix visibility', editable: true },
        update: { value, category: 'authorization', label: 'User access matrix visibility', editable: true },
      });
      await this.audit.createInTransaction(tx, {
        actorId: request.user.userId,
        action: 'TOGGLE_USER_ACCESS_MATRIX',
        resourceType: 'SystemSetting',
        resourceId: key,
        description: 'Changed user access matrix visibility.',
        metadata: { previous: current?.value ?? { enabled: false }, enabled: body.enabled, reason },
        ipAddress: request.ip,
        userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { enabled: body.enabled };
  }

  @Get('users/:userId/access-matrix')
  async getUserAccessMatrix(@Param('userId') userId: string, @Req() request: AuthenticatedRequest) {
    await this.assertCanManageMatrix(request);
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'platform.accessMatrix.enabled' } });
    const enabled = setting?.value === true || (typeof setting?.value === 'object' && setting?.value !== null && (setting.value as { enabled?: boolean }).enabled === true);
    if (!enabled) throw new ForbiddenException('User access matrix visibility is disabled by platform administration.');
    const target = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true, status: true, authorityTier: true } });
    if (!target) throw new NotFoundException('User not found.');
    const persisted = await this.prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { resource: 'asc' }, { action: 'asc' }, { scope: 'asc' }],
      include: {
        rolePermissions: { where: { role: target.role }, select: { role: true } },
        accessGrants: { where: { OR: [{ userId: target.id }, { subjectType: 'USER', subjectId: target.id }] }, select: { userId: true, subjectType: true, subjectId: true, effect: true } },
      },
    });
    const declarations = this.registry.getAll().flatMap((resource) =>
      (resource.capabilities ?? []).flatMap((capability) =>
        capability.scopes.map((scope) => {
          const permission = persisted.find((item) =>
            item.module === resource.module && item.resource === resource.name &&
            item.action === capability.action && item.scope === scope,
          );
          return {
            module: resource.module, section: null, resource: resource.name,
            action: capability.action, scope,
            roleGranted: Boolean(permission?.rolePermissions.length),
            userGrants: (permission?.accessGrants ?? []).map((grant) => ({ effect: grant.effect, subjectType: grant.subjectType })),
            permissionPersisted: Boolean(permission),
          };
        }),
      ),
    );
    return {
      user: target,
      generatedAt: new Date().toISOString(),
      note: 'Registry-declared actions are listed even when no grant exists. Configured role and user-specific grants only; resource ownership, farm relationships, feature switches, account status, and contextual policies may further restrict an action at request time.',
      permissions: declarations,
    };
  }

  @Post('reconcile-registry')
  async reconcileRegistryPermissions(
    @Body() body: { reason?: string },
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = await this.assertCanManageMatrix(request);
    const reason = body?.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new ForbiddenException('A meaningful reconciliation reason (8-500 characters) is required.');
    }
    const before = await this.permissions.getRegistryReconciliation();
    const created = await this.prisma.$transaction(async (tx) => {
      const newPermissions = await this.permissions.reconcileRegistryPermissionsInTransaction(tx);
      await this.audit.createInTransaction(tx, {
        actorId: request.user.userId,
        action: 'RECONCILE_REGISTRY_PERMISSIONS',
        resourceType: 'PermissionRegistry',
        resourceId: 'registry',
        description: 'Reconciled missing Registry-declared permission records.',
        metadata: {
          reason,
          missingBefore: before.summary.missingCount,
          createdCount: newPermissions.length,
          created: newPermissions,
          stalePreserved: before.stale.map((item) => item.id),
          roleGrantsChanged: 0,
        },
        ipAddress: request.ip,
        userAgent: typeof request.headers['user-agent'] === 'string'
          ? request.headers['user-agent']
          : null,
      });
      return newPermissions;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    const reconciliation = await this.permissions.getRegistryReconciliation();
    return {
      actorRole: actor.role,
      createdCount: created.length,
      created,
      roleGrantsChanged: 0,
      stalePreservedCount: reconciliation.summary.staleCount,
      reconciliation,
    };
  }

  @Get('role-grant-reconciliation')
  async getRoleGrantReconciliation(@Req() request: AuthenticatedRequest) {
    await this.assertCanManageMatrix(request);
    return this.permissions.getRegistryRoleGrantReconciliation();
  }

  @Post('reconcile-registry-role-grants')
  async reconcileRegistryRoleGrants(
    @Body() body: { reason?: string },
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = await this.assertCanManageMatrix(request);
    const reason = body?.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new ForbiddenException('A meaningful role-grant reconciliation reason (8-500 characters) is required.');
    }
    const before = await this.permissions.getRegistryRoleGrantReconciliation();
    const created = await this.prisma.$transaction(async (tx) => {
      const newGrants = await this.permissions.reconcileRegistryRoleGrantsInTransaction(tx);
      await this.audit.createInTransaction(tx, {
        actorId: request.user.userId,
        action: 'RECONCILE_REGISTRY_ROLE_GRANTS',
        resourceType: 'PermissionRegistry',
        resourceId: 'registry-role-grants',
        description: 'Added missing role grants declared by the central Registry.',
        metadata: {
          reason,
          missingBefore: before.summary.missingCount,
          createdCount: newGrants.length,
          created: newGrants,
          stalePreserved: before.stale,
          removedCount: 0,
        },
        ipAddress: request.ip,
        userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
      });
      return newGrants;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    const reconciliation = await this.permissions.getRegistryRoleGrantReconciliation();
    return {
      actorRole: actor.role,
      createdCount: created.length,
      created,
      removedCount: 0,
      stalePreservedCount: reconciliation.summary.staleCount,
      reconciliation,
    };
  }

  @Get('reconciliation')
  async getReconciliation(@Req() request: AuthenticatedRequest) {
    await this.assertCanManageMatrix(request);
    return this.permissions.getRegistryReconciliation();
  }

  @Get()
  async getAll(@Req() request: AuthenticatedRequest) {
    await this.assertCanManageMatrix(request);
    return this.permissions.listForAdministration();
  }
}
