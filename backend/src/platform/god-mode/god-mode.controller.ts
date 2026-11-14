import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthorityTier, UserRole } from '@prisma/client';
import type { Request } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { SystemTruthService } from '../registry/system-truth.service';
import { AuditService } from '../audit/audit.service';
import { RegistryService } from '../registry/registry.service';
import { ModuleLifecycleService } from '../registry/module-lifecycle.service';
import { GodModeService } from './god-mode.service';
import { GodConfigurationService } from './god-configuration.service';
import { GodDatabaseCredentialService } from './god-database-credential.service';
import { AiRegistryService } from '../../ai/registry/ai-registry.service';

@Controller('admin/god-mode')
@UseGuards(JwtAuthGuard)
export class GodModeController {
  constructor(
    private readonly godMode: GodModeService,
    private readonly systemTruth: SystemTruthService,
    private readonly prisma: PrismaService,
    private readonly configuration: GodConfigurationService,
    private readonly audit: AuditService,
    private readonly registry: RegistryService,
    private readonly lifecycle: ModuleLifecycleService,
    private readonly databaseCredentials: GodDatabaseCredentialService,
    private readonly aiRegistry: AiRegistryService,
  ) {}

  @Get('overview')
  async overview(@Req() request: Request) {
    await this.assertGod(request);
    const truth = await this.systemTruth.read();
    const [users, activeUsers, superAdmins, gods, modules, resources, fields, permissions, recentAudit] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { status: 'ACTIVE' } }),
        this.prisma.user.count({ where: { role: UserRole.SUPER_ADMIN } }),
        this.prisma.user.count({ where: { authorityTier: AuthorityTier.SYSTEM_GOD } }),
        this.prisma.entity.count(),
        this.prisma.entity.count(),
        this.prisma.fieldPermission.count(),
        this.prisma.permission.count(),
        this.prisma.auditEvent.findMany({
          orderBy: { createdAt: 'desc' },
          take: 12,
          select: { id: true, action: true, resourceType: true, resourceId: true, description: true, createdAt: true },
        }).catch(() => []),
      ]);

    return {
      identity: truth.authority.god,
      root: truth.root,
      runtime: truth.runtime,
      paths: truth.paths,
      environmentKeys: truth.configuration.environmentKeys,
      credentialPolicy: truth.credentialPolicy,
      registry: truth.registry,
      controlPlane: truth.godModeControlPlane,
      startupInvariant: truth.startupInvariant,
      health: { api: true },
      counts: { users, activeUsers, superAdmins, systemGods: gods, modules, resources, fields, permissions },
      credential: await this.godMode.credentialStatus(),
      recentAudit,
      recovery: { singletonEnforced: gods === 1, canonicalIdentityPresent: true, protected: true },
    };
  }

  @Get('ai-control-plane')
  async aiControlPlane(@Req() request: Request) {
    await this.assertGod(request);
    return this.aiRegistry.getControlPlaneOverview();
  }

  @Get('ai-control-plane/files/:key')
  async getAiConfigurationFile(@Req() request: Request, @Param('key') key: string) {
    await this.assertGod(request);
    return this.aiRegistry.getGovernedFile(key);
  }

  @Get('ai-control-plane/files/:key/revision')
  async aiConfigurationRevision(@Req() request: Request, @Param('key') key: string) {
    await this.assertGod(request);
    return this.aiRegistry.getGovernedFileRevision(key);
  }

  @Get('ai-control-plane/files/:key/snapshots')
  async aiConfigurationSnapshots(@Req() request: Request, @Param('key') key: string) {
    await this.assertGod(request);
    return this.aiRegistry.listGovernedSnapshots(key);
  }

  @Post('ai-control-plane/files/:key/rollback')
  async rollbackAiConfiguration(
    @Req() request: Request,
    @Param('key') key: string,
    @Body() body: { snapshotId?: string; expectedSha256?: string; reason?: string },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    if (!body?.reason || body.reason.trim().length < 8 || body.reason.length > 500) {
      throw new ForbiddenException('A meaningful rollback reason (8–500 characters) is required.');
    }
    await this.audit.create({
      actorId, action: 'GOD_MODE_AI_CONFIGURATION_ROLLBACK_REQUESTED',
      resourceType: 'AI_REGISTRY_FILE', resourceId: key,
      description: 'AI registry snapshot rollback requested. Snapshot: ' + (body.snapshotId ?? 'missing') + '; reason: ' + body.reason.trim(),
    });
    const result = this.aiRegistry.restoreGovernedSnapshot(key, body.snapshotId ?? '', body.expectedSha256 ?? '');
    await this.audit.create({
      actorId, action: 'GOD_MODE_AI_CONFIGURATION_ROLLED_BACK',
      resourceType: 'AI_REGISTRY_FILE', resourceId: key,
      description: 'AI registry snapshot restored. Revision: ' + result.sha256 + '; recovery snapshot: ' + result.snapshotId,
    }).catch(async (error) => {
      try { this.aiRegistry.restoreGovernedSnapshot(key, result.snapshotId, result.sha256); }
      catch { throw new Error('Rollback audit failed and automatic configuration recovery failed; inspect God Mode recovery snapshots immediately.'); }
      throw error;
    });
    return { ...result, audited: true };
  }

  @Patch('ai-control-plane/files/:key')
  async updateAiConfiguration(
    @Req() request: Request,
    @Param('key') key: string,
    @Body() body: { value?: unknown; expectedSha256?: string; reason?: string },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    if (!body?.reason || body.reason.trim().length < 8 || body.reason.length > 500) {
      throw new ForbiddenException('A meaningful change reason (8–500 characters) is required.');
    }
    await this.audit.create({
      actorId, action: 'GOD_MODE_AI_CONFIGURATION_CHANGE_REQUESTED',
      resourceType: 'AI_REGISTRY_FILE', resourceId: key,
      description: 'Governed AI configuration change requested. Reason: ' + body.reason.trim(),
    });
    const result = this.aiRegistry.updateGovernedFile(key, body.value, body.expectedSha256 ?? '');
    try {
      await this.audit.create({
        actorId,
        action: 'GOD_MODE_AI_CONFIGURATION_UPDATED',
        resourceType: 'AI_REGISTRY_FILE',
        resourceId: key,
        description: 'Governed AI registry file updated. Reason: ' + body.reason.trim() + '; revision: ' + result.sha256 + '; snapshot: ' + result.snapshotId,
      });
    } catch (auditError) {
      try { this.aiRegistry.restoreGovernedSnapshot(key, result.snapshotId, result.sha256); }
      catch { throw new Error('AI configuration audit failed and automatic recovery failed; inspect God Mode recovery snapshots immediately.'); }
      throw auditError;
    }
    return { ...result, audited: true };
  }

  @Get('system-truth')
  async systemTruthView(@Req() request: Request) {
    await this.assertGod(request);
    return this.systemTruth.read();
  }

  @Get('credential-status')
  async credentialStatus(@Req() request: Request) {
    await this.assertGod(request);
    return this.godMode.credentialStatus();
  }

  @Get('validation-policy')
  async validationPolicy(@Req() request: Request) {
    await this.assertGod(request);
    return this.configuration.getValidationPolicy();
  }

  @Patch('validation-policy')
  async updateValidationPolicy(@Req() request: Request, @Body() body: { value?: unknown; reason?: string }) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    const reason = body?.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new BadRequestException('A meaningful validation-policy change reason (8-500 characters) is required.');
    }
    return this.configuration.updateValidationPolicy(body?.value, actorId, reason);
  }

  @Get('database-credential')
  async databaseCredential(@Req() request: Request) {
    await this.assertGod(request);
    return this.databaseCredentials.status();
  }

  @Post('database-credential/rotate')
  async rotateDatabaseCredential(
    @Req() request: Request,
    @Body() body: { newPassword?: string; reason?: string },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    const reason = body?.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new BadRequestException('A meaningful database credential rotation reason (8-500 characters) is required.');
    }
    return this.databaseCredentials.rotatePassword(body?.newPassword ?? '', actorId, reason);
  }

  @Get('authority')
  async authority(@Req() request: Request) {
    await this.assertGod(request);
    const [permissions, rolePermissions] = await Promise.all([
      this.prisma.permission.findMany({
        orderBy: [{ module: 'asc' }, { resource: 'asc' }, { action: 'asc' }, { scope: 'asc' }],
      }),
      this.prisma.rolePermission.findMany({
        include: { permission: true },
        orderBy: [{ role: 'asc' }, { permission: { module: 'asc' } }],
      }),
    ]);
    return { roles: Object.values(UserRole), permissions, rolePermissions };
  }

  @Patch('authority/role-permission')
  async updateRolePermission(
    @Req() request: Request,
    @Body() body: {
      role: UserRole; module: string; section?: string | null; resource?: string | null;
      action: string; scope: string; enabled: boolean; reason?: string;
    },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    if (!body || !Object.values(UserRole).includes(body.role) || !body.module?.trim() || !body.action?.trim() || !body.scope?.trim()) {
      throw new BadRequestException('A valid role, module, action and scope are required.');
    }
    if (typeof body.enabled !== 'boolean') throw new BadRequestException('Permission enabled must be a boolean.');
    const reason = body.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new BadRequestException('A meaningful God Mode permission-change reason (8-500 characters) is required.');
    }

    const module = body.module.trim();
    const section = body.section?.trim() || null;
    const resourceName = body.resource?.trim() || null;
    const action = body.action.trim();
    const scope = body.scope.trim();
    if (!this.registry.getModule(module)) throw new ForbiddenException('Permission module is not declared by the canonical Registry.');
    if (resourceName) {
      const resource = this.registry.get(resourceName);
      const declared = resource && resource.module === module && (resource.capabilities ?? []).some((capability) =>
        capability.action === action && capability.scopes.includes(scope as never),
      );
      if (!declared) throw new ForbiddenException('Resource permission is not declared by the canonical Registry.');
    }

    return this.prisma.$transaction(async (tx) => {
      let permission = await tx.permission.findFirst({ where: { module, section, resource: resourceName, action, scope } });
      if (!permission) {
        permission = await tx.permission.create({ data: { module, section, resource: resourceName, action, scope } });
      }
      if (body.enabled) {
        await tx.rolePermission.upsert({
          where: { role_permissionId: { role: body.role, permissionId: permission.id } },
          create: { role: body.role, permissionId: permission.id }, update: {},
        });
      } else {
        await tx.rolePermission.deleteMany({ where: { role: body.role, permissionId: permission.id } });
      }
      await this.audit.createInTransaction(tx, {
        actorId, action: 'GOD_AUTHORITY_POLICY_UPDATED', resourceType: 'ROLE_PERMISSION', resourceId: permission.id,
        description: 'God ' + (body.enabled ? 'enabled ' : 'disabled ') + body.role + ' permission ' + module + ':' + action + ':' + scope + '.',
        metadata: { role: body.role, module, section, resource: resourceName, action, scope, enabled: body.enabled, reason },
      });
      return { role: body.role, permission, enabled: body.enabled };
    });
  }

  @Get('capabilities')
  async capabilities(@Req() request: Request) {
    await this.assertGod(request);
    const resources = this.registry.getAll();
    const permissions = await this.prisma.permission.findMany({
      where: { resource: { not: null } },
      include: { rolePermissions: true },
      orderBy: [{ module: 'asc' }, { resource: 'asc' }, { action: 'asc' }, { scope: 'asc' }],
    });
    const declarations = resources.flatMap((resource) =>
      (resource.capabilities ?? []).flatMap((capability) =>
        capability.scopes.map((scope) => ({
          module: resource.module, resource: resource.name,
          action: capability.action, scope,
        })),
      ),
    );
    const declaredKeys = new Set(
      declarations.map((item) => item.module + '|' + item.resource + '|' + item.action + '|' + item.scope),
    );
    return {
      declarations,
      policies: permissions
        .filter((permission) =>
          declaredKeys.has(permission.module + '|' + permission.resource + '|' + permission.action + '|' + permission.scope),
        )
        .map((permission) => ({
          id: permission.id, module: permission.module, resource: permission.resource,
          action: permission.action, scope: permission.scope,
          roles: permission.rolePermissions.map((entry) => entry.role),
        })),
    };
  }

  @Patch('capabilities/role-policy')
  async updateCapabilityPolicy(
    @Req() request: Request,
    @Body() body: {
      role: UserRole; module: string; resource: string; action: string;
      scope: string; enabled: boolean; reason?: string;
    },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    if (!body || !Object.values(UserRole).includes(body.role) || typeof body.enabled !== 'boolean') {
      throw new BadRequestException('A valid role and boolean enabled value are required.');
    }
    const reason = body.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new BadRequestException('A meaningful God Mode capability-change reason (8-500 characters) is required.');
    }
    const module = body.module?.trim();
    const resourceName = body.resource?.trim();
    const action = body.action?.trim();
    const scope = body.scope?.trim();
    if (!module || !resourceName || !action || !scope) {
      throw new BadRequestException('Module, resource, action and scope are required.');
    }
    const resource = this.registry.get(resourceName);
    if (!resource || resource.module !== module) {
      throw new ForbiddenException('Resource is not registered under the requested module.');
    }
    const capability = resource.capabilities?.find((entry) =>
      entry.action === action && entry.scopes.includes(scope as never),
    );
    if (!capability) {
      throw new ForbiddenException('Capability is not declared by the canonical Registry.');
    }

    return this.prisma.$transaction(async (tx) => {
      let permission = await tx.permission.findFirst({
        where: { module, section: null, resource: resourceName, action, scope },
      });
      if (!permission) {
        permission = await tx.permission.create({
          data: { module, section: null, resource: resourceName, action, scope },
        });
      }
      if (body.enabled) {
        await tx.rolePermission.upsert({
          where: { role_permissionId: { role: body.role, permissionId: permission.id } },
          create: { role: body.role, permissionId: permission.id }, update: {},
        });
      } else {
        await tx.rolePermission.deleteMany({ where: { role: body.role, permissionId: permission.id } });
      }
      await this.audit.createInTransaction(tx, {
        actorId, action: 'GOD_CAPABILITY_POLICY_UPDATED', resourceType: 'RESOURCE_CAPABILITY', resourceId: permission.id,
        description: 'God ' + (body.enabled ? 'enabled ' : 'disabled ') + body.role + ' capability ' + module + ':' + resourceName + ':' + action + ':' + scope + '.',
        metadata: { role: body.role, module, resource: resourceName, action, scope, enabled: body.enabled, reason },
      });
      return { role: body.role, module, resource: resourceName, action, scope, enabled: body.enabled, permission };
    });
  }

  @Get('modules')
  async modules(@Req() request: Request) {
    await this.assertGod(request);
    return this.registry.getAllModules().map((module) => ({
      ...module,
      status: this.lifecycle.getStatus(module.id),
    }));
  }

  @Patch('modules/:moduleId/lifecycle')
  async updateModuleLifecycle(
    @Req() request: Request,
    @Param('moduleId') moduleId: string,
    @Body() body: { lifecycle?: 'ACTIVE' | 'DISABLED' | 'DEPRECATED'; reason?: string },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    if (!body?.lifecycle) throw new ForbiddenException('Lifecycle state is required.');
    return this.lifecycle.updateLifecycle(moduleId, body.lifecycle, actorId, body.reason ?? '', {
      ipAddress: request.ip,
      userAgent: typeof request.headers['user-agent'] === 'string'
        ? request.headers['user-agent']
        : null,
    });
  }

  @Post('modules/:moduleId/lifecycle/rollback/:version')
  async rollbackModuleLifecycle(
    @Req() request: Request,
    @Param('moduleId') moduleId: string,
    @Param('version') version: string,
    @Body() body: { reason?: string },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    return this.lifecycle.rollbackLifecycle(
      moduleId,
      Number(version),
      actorId,
      body?.reason ?? '',
      {
        ipAddress: request.ip,
        userAgent: typeof request.headers['user-agent'] === 'string'
          ? request.headers['user-agent']
          : null,
      },
    );
  }

  @Get('modules/:moduleId/lifecycle/history')
  async moduleLifecycleHistory(
    @Req() request: Request,
    @Param('moduleId') moduleId: string,
  ) {
    await this.assertGod(request);
    return this.lifecycle.getHistory(moduleId);
  }

  @Get('resources')
  async resources(@Req() request: Request) {
    await this.assertGod(request);
    return this.registry.getAll();
  }

  @Get('fields')
  async fields(@Req() request: Request) {
    await this.assertGod(request);
    return this.registry.getAllFields();
  }

  @Post('configuration/:stableId/approval-requests')
  async requestConfigurationApproval(
    @Req() request: Request,
    @Param('stableId') stableId: string,
    @Body() body: { action?: 'UPDATE' | 'ROLLBACK'; value?: unknown; targetSnapshotVersion?: number; reason?: string },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    return this.configuration.requestApproval(
      stableId,
      body?.action ?? 'UPDATE',
      actorId,
      body?.reason ?? '',
      body?.value,
      body?.targetSnapshotVersion,
    );
  }

  @Get('configuration')
  async configurationList(@Req() request: Request) {
    await this.assertGod(request);
    return this.configuration.list();
  }

  @Get('configuration/:stableId')
  async configurationGet(@Req() request: Request, @Param('stableId') stableId: string) {
    await this.assertGod(request);
    return this.configuration.get(stableId);
  }

  @Get('configuration/:stableId/snapshots')
  async configurationSnapshots(@Req() request: Request, @Param('stableId') stableId: string) {
    await this.assertGod(request);
    return this.configuration.snapshots(stableId);
  }

  @Post('configuration/:stableId/rollback/:version')
  async configurationRollback(
    @Req() request: Request,
    @Param('stableId') stableId: string,
    @Param('version') version: string,
    @Body() body: { reason?: string },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    const reason = body?.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new BadRequestException('A meaningful God configuration rollback reason (8-500 characters) is required.');
    }
    return this.configuration.rollback(stableId, Number(version), actorId, reason);
  }

  @Patch('configuration/:stableId')
  async configurationUpdate(
    @Req() request: Request,
    @Param('stableId') stableId: string,
    @Body() body: { value?: unknown; reason?: string },
  ) {
    await this.assertGod(request);
    const actorId = (request.user as { userId?: string }).userId;
    if (!actorId) throw new ForbiddenException('God Mode identity required.');
    const reason = body?.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new BadRequestException('A meaningful God configuration change reason (8-500 characters) is required.');
    }
    return this.configuration.update(stableId, body?.value, actorId, reason);
  }

  private async assertGod(request: Request): Promise<void> {
    const userId = (request.user as { userId?: string } | undefined)?.userId;
    if (!userId) throw new ForbiddenException('God Mode identity required.');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, role: true, authorityTier: true, status: true },
    });

    if (
      user?.status !== 'ACTIVE' ||
      user?.authorityTier !== AuthorityTier.SYSTEM_GOD ||
      user.email?.toLowerCase() !== GodModeService.GOD_EMAIL ||
      user.role !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('God Mode identity required.');
    }
  }
}
