import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Patch, Post, Query, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { AuthorityTier, Prisma, UserRole } from '@prisma/client';

import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PermissionService } from '../authorization/permission.service';
import { AuthorizationService } from '../authorization/authorization.service';
import { AuthorizationAction } from '../authorization/authorization.types';
import { RegistryService } from '../registry/registry.service';
import { ModuleLifecycleService } from '../registry/module-lifecycle.service';
import { CredentialArtifactService } from '../../credential-artifact.service';
import { GodConfigurationService } from '../god-mode/god-configuration.service';

type SuperAdminRequest = {
  user?: { userId?: string; role?: UserRole };
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
};

@Controller('admin/super-control')
@UseGuards(JwtAuthGuard)
export class SuperAdminControlController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: RegistryService,
    private readonly lifecycle: ModuleLifecycleService,
    private readonly permissions: PermissionService,
    private readonly audit: AuditService,
    private readonly credentialArtifacts: CredentialArtifactService,
    private readonly authorization: AuthorizationService,
    private readonly godConfiguration: GodConfigurationService,
  ) {}

  private assertSuperAdmin(request: SuperAdminRequest): void {
    if (request.user?.role !== UserRole.SUPER_ADMIN) {
      throw new UnauthorizedException('Super Admin access required.');
    }
  }

  private async assertCanManageModuleLifecycle(
    request: SuperAdminRequest,
    action: AuthorizationAction = AuthorizationAction.READ,
  ) {
    const actorId = request.user?.userId;
    if (!actorId) throw new ForbiddenException('An authenticated platform administrator is required.');
    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
      select: { role: true, authorityTier: true, status: true },
    });
    if (
      !actor ||
      actor.status !== 'ACTIVE' ||
      (actor.role !== UserRole.ADMIN &&
        actor.role !== UserRole.SUPER_ADMIN &&
        actor.authorityTier !== AuthorityTier.SYSTEM_GOD)
    ) {
      throw new ForbiddenException('Admin, Super Admin, or God Mode authority is required.');
    }
    await this.authorization.assertCan({
      user: { userId: actorId, role: actor.role },
      module: 'platform',
      resource: 'moduleLifecycle',
      action,
      ownerId: actorId,
    });
    return actor;
  }

  @Get('modules')
  async modules(@Req() request: SuperAdminRequest) {
    await this.assertCanManageModuleLifecycle(request);
    const modules = this.registry.getAllModules();
    return {
      modules,
      statuses: modules.map((module) => this.lifecycle.getStatus(module.id)).filter(Boolean),
      resources: this.registry.getAll(),
    };
  }

  @Get('modules/:moduleId/lifecycle/history')
  async moduleLifecycleHistory(
    @Param('moduleId') moduleId: string,
    @Req() request: SuperAdminRequest,
  ) {
    await this.assertCanManageModuleLifecycle(request);
    return this.lifecycle.getHistory(moduleId);
  }

  @Post('modules/:moduleId/lifecycle/rollback/:version')
  async rollbackModuleLifecycle(
    @Param('moduleId') moduleId: string,
    @Param('version') version: string,
    @Body() body: { reason?: string },
    @Req() request: SuperAdminRequest,
  ) {
    const actor = await this.assertCanManageModuleLifecycle(request, AuthorizationAction.UPDATE);
    const targetVersion = Number(version);
    const history = await this.lifecycle.getHistory(moduleId, 100);
    const target = history.find((event) =>
      Number((event.metadata as Record<string, unknown> | null)?.version) === targetVersion,
    );
    if (!target) throw new ForbiddenException('The requested lifecycle version is unavailable.');
    const previousState = (target.metadata as Record<string, unknown>).from;
    if (actor.role === UserRole.ADMIN && previousState === 'DEPRECATED') {
      throw new ForbiddenException('Only Super Admin or God Mode may restore a deprecated module state.');
    }
    return this.lifecycle.rollbackLifecycle(
      moduleId,
      targetVersion,
      request.user!.userId!,
      body?.reason ?? '',
      {
        ipAddress: request.ip,
        userAgent: typeof request.headers?.['user-agent'] === 'string'
          ? request.headers['user-agent']
          : null,
      },
    );
  }

  @Patch('modules/:moduleId/lifecycle')
  async updateModuleLifecycle(
    @Param('moduleId') moduleId: string,
    @Body() body: { lifecycle?: 'ACTIVE' | 'DISABLED' | 'DEPRECATED'; reason?: string },
    @Req() request: SuperAdminRequest,
  ) {
    const actor = await this.assertCanManageModuleLifecycle(request, AuthorizationAction.UPDATE);
    if (!body?.lifecycle) throw new ForbiddenException('Lifecycle state is required.');
    if (actor.role === UserRole.ADMIN && body.lifecycle === 'DEPRECATED') {
      throw new ForbiddenException('Only Super Admin or God Mode may deprecate a module.');
    }
    return this.lifecycle.updateLifecycle(
      moduleId,
      body.lifecycle,
      request.user!.userId!,
      body.reason ?? '',
      {
        ipAddress: request.ip,
        userAgent: typeof request.headers?.['user-agent'] === 'string'
          ? request.headers['user-agent']
          : null,
      },
    );
  }

  @Get('governance-approvals')
  async governanceApprovals(@Req() request: SuperAdminRequest) {
    this.assertSuperAdmin(request);
    return this.godConfiguration.listPendingApprovals();
  }

  @Post('governance-approvals/:approvalId/decision')
  async decideGovernanceApproval(
    @Param('approvalId') approvalId: string,
    @Body() body: { decision?: 'APPROVE' | 'REJECT'; reason?: string },
    @Req() request: SuperAdminRequest,
  ) {
    this.assertSuperAdmin(request);
    const actorId = request.user?.userId;
    if (!actorId) throw new ForbiddenException('Authenticated Super Admin identity required.');
    return this.godConfiguration.decideApproval(
      approvalId,
      actorId,
      body?.decision ?? 'REJECT',
      body?.reason ?? '',
    );
  }

  @Get('overview')
  async overview(@Req() request: SuperAdminRequest) {
    this.assertSuperAdmin(request);
    const [users, reconciliation, audit, credentials] = await Promise.all([
      this.prisma.user.groupBy({ by: ['status'], _count: { _all: true } }),
      this.permissions.getRegistryReconciliation(),
      this.audit.getRecentActivity(12),
      this.credentialArtifacts.status(),
    ]);
    const modules = this.registry.getAllModules();
    const moduleStatus = modules.map((module) => this.lifecycle.getStatus(module.id)).filter(Boolean);
    const rawDatabaseUrl = process.env.DATABASE_URL ?? '';
    let database = { provider: 'postgresql', host: '', port: '5432', database: '', username: '' };
    try {
      const url = new URL(rawDatabaseUrl);
      database = {
        provider: url.protocol.replace(':', ''),
        host: url.hostname,
        port: url.port || '5432',
        database: url.pathname.replace(/^\//, ''),
        username: url.username,
      };
    } catch {}
    return {
      version: 2,
      identity: { controlPlane: 'SUPER_ADMIN', currentRole: request.user?.role ?? null },
      overview: {
        users: users.reduce((sum, item) => sum + item._count._all, 0),
        activeUsers: users.find((item) => item.status === 'ACTIVE')?._count._all ?? 0,
        modules: modules.length,
        resources: this.registry.getAll().length,
        fields: this.registry.getAllFields().length,
        permissions: reconciliation.summary.persistedResourcePermissionCount,
        permissionCoverage: reconciliation.summary.declaredCount
          ? Math.round((reconciliation.summary.coveredCount / reconciliation.summary.declaredCount) * 100)
          : 0,
        auditEvents: audit.length,
      },
      modules: moduleStatus,
      resources: this.registry.getAll().map((resource) => ({
        name: resource.name,
        module: resource.module,
        capabilities: resource.capabilities ?? [],
      })),
      usersByStatus: users.map((item) => ({ status: item.status, count: item._count._all })),
      permissions: reconciliation,
      audit,
      database,
      credentialArtifacts: credentials,
      controls: {
        uiTheme: true,
        audit: true,
        perUserAccess: true,
        perModuleAccess: true,
        resourceCrud: true,
        lifecycle: true,
        databaseParameters: true,
        credentialArtifacts: true,
        rolePermissionControl: true,
      },
    };
  }

  @Get('audit')
  async auditEvents(@Req() request: SuperAdminRequest, @Query('limit') limit?: string) {
    this.assertSuperAdmin(request);
    const parsed = Math.min(Math.max(Number.parseInt(limit ?? '100', 10) || 100, 1), 500);
    return this.audit.getRecentActivity(parsed);
  }

  @Get('roles')
  async roles(@Req() request: SuperAdminRequest) {
    this.assertSuperAdmin(request);
    const [users, rolePermissions] = await Promise.all([
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      this.prisma.rolePermission.groupBy({ by: ['role'], _count: { _all: true } }),
    ]);
    return Object.values(UserRole).map((role) => ({
      role,
      userCount: users.find((item) => item.role === role)?._count._all ?? 0,
      permissionCount: rolePermissions.find((item) => item.role === role)?._count._all ?? 0,
    }));
  }

  private isDeclaredRolePermission(permission: {
    module: string; resource: string | null; action: string; scope: string;
  }): boolean {
    if (permission.resource === null) return Boolean(this.registry.getModule(permission.module));
    const resource = this.registry.get(permission.resource);
    return Boolean(resource && resource.module === permission.module &&
      (resource.capabilities ?? []).some((capability) =>
        capability.action === permission.action && capability.scopes.includes(permission.scope as never),
      ));
  }

  @Get('roles/:role/permissions')
  async rolePermissions(@Param('role') roleName: string, @Req() request: SuperAdminRequest) {
    this.assertSuperAdmin(request);
    const role = this.parseRole(roleName);
    const permissions = await this.prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { resource: 'asc' }, { action: 'asc' }, { scope: 'asc' }],
      select: {
        id: true, module: true, section: true, resource: true, action: true, scope: true,
        inherited: true,
        rolePermissions: { where: { role }, select: { role: true } },
      },
    });
    return permissions.map((permission) => ({
      ...permission,
      registryDeclared: this.isDeclaredRolePermission(permission),
    }));
  }

  @Patch('roles/:role/permissions')
  async setRolePermissions(
    @Param('role') roleName: string,
    @Body() body: { permissionIds?: string[]; reason?: string },
    @Req() request: SuperAdminRequest,
  ) {
    this.assertSuperAdmin(request);
    const role = this.parseRole(roleName);
    if (role === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Changing Super Admin authority is a God Mode root-only action.');
    }
    const actorId = request.user?.userId;
    if (!actorId) throw new ForbiddenException('An authenticated Super Admin is required.');
    if (!Array.isArray(body?.permissionIds)) {
      throw new BadRequestException('A complete permission ID list is required.');
    }
    const reason = body.reason?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new BadRequestException('A meaningful permission-change reason (8-500 characters) is required.');
    }
    const permissionIds = [...new Set(body.permissionIds.filter((id): id is string =>
      typeof id === 'string' && Boolean(id.trim()),
    ).map((id) => id.trim()))];

    return this.prisma.$transaction(async (tx) => {
      const requested = permissionIds.length
        ? await tx.permission.findMany({
            where: { id: { in: permissionIds } },
            select: { id: true, module: true, resource: true, action: true, scope: true },
          })
        : [];
      const currentGrants = await tx.rolePermission.findMany({
        where: { role },
        select: {
          permissionId: true,
          permission: { select: { module: true, resource: true, action: true, scope: true } },
        },
      });
      const requestedById = new Map(requested.map((permission) => [permission.id, permission]));
      const currentById = new Map(currentGrants.map((grant) => [grant.permissionId, grant]));
      const unknownIds = permissionIds.filter((id) => !requestedById.has(id));
      if (unknownIds.length) {
        throw new BadRequestException('Unknown permission IDs: ' + unknownIds.join(', ') + '.');
      }
      const invalidNewGrants = requested.filter((permission) =>
        !this.isDeclaredRolePermission(permission) && !currentById.has(permission.id),
      );
      if (invalidNewGrants.length) {
        throw new ForbiddenException('Stale or undeclared permissions cannot be newly assigned. Existing legacy grants are preserved for review.');
      }

      const requestedDeclaredIds = requested
        .filter((permission) => this.isDeclaredRolePermission(permission))
        .map((permission) => permission.id);
      const currentDeclaredIds = currentGrants
        .filter((grant) => this.isDeclaredRolePermission(grant.permission))
        .map((grant) => grant.permissionId);
      const stalePreservedIds = currentGrants
        .filter((grant) => !this.isDeclaredRolePermission(grant.permission))
        .map((grant) => grant.permissionId);
      const removeIds = currentDeclaredIds.filter((id) => !requestedDeclaredIds.includes(id));
      const addIds = requestedDeclaredIds.filter((id) => !currentById.has(id));

      if (removeIds.length) {
        await tx.rolePermission.deleteMany({ where: { role, permissionId: { in: removeIds } } });
      }
      if (addIds.length) {
        await tx.rolePermission.createMany({
          data: addIds.map((permissionId) => ({ role, permissionId })),
          skipDuplicates: true,
        });
      }
      const finalPermissionIds = [...new Set([...requestedDeclaredIds, ...stalePreservedIds])];
      await this.audit.createInTransaction(tx, {
        actorId,
        action: 'UPDATE_ROLE_PERMISSIONS',
        resourceType: 'RolePermission',
        resourceId: role,
        description: 'Updated declared permissions for role ' + role + '.',
        metadata: {
          role, reason,
          beforePermissionIds: currentGrants.map((grant) => grant.permissionId),
          afterPermissionIds: finalPermissionIds,
          addedPermissionIds: addIds,
          removedPermissionIds: removeIds,
          stalePreservedIds,
          staleGrantsChanged: 0,
        },
        ipAddress: request.ip ?? null,
        userAgent: typeof request.headers?.['user-agent'] === 'string' ? request.headers['user-agent'] : null,
      });
      return {
        role,
        permissionIds: finalPermissionIds,
        addedCount: addIds.length,
        removedCount: removeIds.length,
        stalePreservedIds,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  @Get('validations')
  async validations(@Req() request: SuperAdminRequest) {
    this.assertSuperAdmin(request);
    const fields = this.registry.getAllFields();
    const resources = this.registry.getAll();
    const modules = this.registry.getAllModules();
    return {
      policy: 'CANONICAL_REGISTRY',
      contactPolicy: { emailDuplicate: 'BLOCK', mobileDuplicate: 'TRANSFER_REQUIRED', emailMobileCombinationDuplicate: 'BLOCK' },
      summary: { fields: fields.length, resources: resources.length, modules: modules.length },
      fields: fields.map((field) => ({ name: field.name, type: field.type, validation: field.validation ?? {}, normalization: field.normalization ?? {} })),
    };
  }

  @Get('access/users')
  async userAccess(@Req() request: SuperAdminRequest) {
    this.assertSuperAdmin(request);
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, email: true, role: true, status: true, isVerified: true },
    });
    return users.map((user) => ({ user, accessModel: 'ROLE_BASED', role: user.role }));
  }

  @Get('access/modules')
  async moduleAccess(@Req() request: SuperAdminRequest) {
    this.assertSuperAdmin(request);
    const modules = this.registry.getAllModules();
    const permissions = await this.prisma.rolePermission.findMany({
      select: { role: true, permission: { select: { module: true, resource: true, action: true, scope: true } } },
    });
    return modules.map((module) => ({
      module: module.id,
      name: module.name,
      dependencies: module.dependencies ?? [],
      access: Object.values(UserRole).map((role) => ({
        role,
        permissions: permissions.filter((item) => item.role === role && item.permission.module === module.id).map((item) => item.permission),
      })),
    }));
  }

  @Get('settings')
  async settings(@Req() request: SuperAdminRequest) {
    this.assertSuperAdmin(request);
    const modules = this.registry.getAllModules();
    const resources = this.registry.getAll();
    const fields = this.registry.getAllFields();
    return {
      version: 1,
      source: 'PERSISTED_PLATFORM_CONTROL',
      controlPlane: 'SUPER_ADMIN',
      registry: { policy: 'CANONICAL_REGISTRY', modules: modules.length, resources: resources.length, fields: fields.length },
      access: { model: 'ROLE_BASED', perUser: true, perModule: true, rolePermission: true },
      lifecycle: { managed: true, persisted: true, audited: true },
      security: { secretsMaskedByDefault: true, credentialArtifactsManaged: true },
      runtime: { healthChecks: true, routeInventory: true },
    };
  }

  @Get('connections')
  async connections(@Req() request: SuperAdminRequest, @Query('reveal') reveal?: string) {
    this.assertSuperAdmin(request);
    const sensitive = reveal === 'true';
    const raw = process.env.DATABASE_URL ?? '';
    let database: Record<string, unknown> = { provider: 'postgresql', host: '', port: '5432', database: '', username: '', password: sensitive ? '' : '••••••••••••', databaseUrl: sensitive ? raw : '••••••••••••', sensitiveRevealed: sensitive };
    try {
      const url = new URL(raw);
      database = { provider: url.protocol.replace(':', ''), host: url.hostname, port: url.port || '5432', database: url.pathname.replace(/^\//, ''), username: url.username, password: sensitive ? url.password : '••••••••••••', databaseUrl: sensitive ? raw : '••••••••••••', sensitiveRevealed: sensitive };
    } catch {}
    const credentials = await this.credentialArtifacts.status();
    return {
      version: 1,
      connections: [
        { id: 'database', name: 'Primary Database', type: 'DATABASE', status: database.host ? 'CONFIGURED' : 'NOT_CONFIGURED', configuration: database },
        { id: 'backend-api', name: 'Backend API', type: 'SERVICE', status: 'HEALTHY', basePath: '/api/v1' },
        { id: 'registry', name: 'Canonical Registry', type: 'SERVICE', status: 'HEALTHY', modules: this.registry.getAllModules().length, resources: this.registry.getAll().length },
        { id: 'credentials', name: 'Credential Artifacts', type: 'CREDENTIALS', status: 'CONFIGURED', artifactDirectory: credentials.artifactDirectory, files: credentials.files },
        { id: 'runtime', name: 'Application Runtime', type: 'RUNTIME', status: 'HEALTHY' },
      ],
      routes: ['/api/v1/registry', '/api/v1/platform/permissions', '/api/v1/platform/audit', '/api/v1/admin/super-control'],
    };
  }

  private parseRole(roleName: string): UserRole {
    const normalized = roleName.toUpperCase() as UserRole;
    if (!Object.values(UserRole).includes(normalized)) {
      throw new UnauthorizedException(`Unknown role: ${roleName}`);
    }
    return normalized;
  }
}
