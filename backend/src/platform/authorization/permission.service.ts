import { Injectable } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import { RegistryService } from '../registry/registry.service';

export interface EnsurePermissionInput {
  module: string;
  resource: string;
  action: string;
  scope: string;
}

export interface FindAuthorizationPermissionsInput {
  module: string;
  section?: string;
  resource: string;
  action: string;
  role: UserRole;
  userId: string;
}

export type AuthorizationPermission = Prisma.PermissionGetPayload<{
  include: {
    rolePermissions: true;
    accessGrants: true;
  };
}>;

@Injectable()
export class PermissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: RegistryService,
  ) {}

  async findForAuthorization(
    input: FindAuthorizationPermissionsInput,
  ): Promise<AuthorizationPermission[]> {
    const permissions = await this.prisma.permission.findMany({
      where: {
        action: input.action,
        OR: [
          {
            module: input.module,
            section: input.section ?? null,
            resource: input.resource,
          },
          {
            module: input.module,
            section: input.section ?? null,
            resource: null,
          },
          {
            module: input.module,
            section: null,
            resource: null,
          },
        ],
      },
      include: {
        rolePermissions: {
          where: {
            role: input.role,
          },
        },
        accessGrants: {
          where: {
            OR: [
              {
                userId: input.userId,
              },
              {
                userId: null,
              },
            ],
          },
        },
      },
    });

    return permissions.filter((permission) =>
      this.isDeclaredCapability(permission),
    );
  }

  private isDeclaredCapability(
    permission: AuthorizationPermission,
  ): boolean {
    // Registry-declared capabilities are authoritative for
    // resource-specific permissions.
    //
    // Wildcard/module-level permissions are intentionally preserved
    // because they are not resource capabilities and are used by
    // existing platform authorization paths.
    if (!permission.resource) {
      return true;
    }

    return this.isDeclaredCapabilityInput(
      permission.module,
      permission.resource,
      permission.action,
      permission.scope,
    );
  }

  private isDeclaredCapabilityInput(
    module: string,
    resourceName: string,
    action: string,
    scope: string,
  ): boolean {
    const resource = this.registry.get(resourceName);

    if (!resource) {
      return false;
    }

    if (resource.module !== module) {
      return false;
    }

    return (resource.capabilities ?? []).some(
      (capability) =>
        capability.action === action &&
        capability.scopes.includes(
          scope as (typeof capability.scopes)[number],
        ),
    );
  }

  async ensurePermission(
    input: EnsurePermissionInput,
  ): Promise<{ id: string }> {
    if (
      !this.isDeclaredCapabilityInput(
        input.module,
        input.resource,
        input.action,
        input.scope,
      )
    ) {
      throw new Error(
        `Undeclared Registry capability: ${input.module}/${input.resource}/${input.action}/${input.scope}`,
      );
    }

    const permission = await this.prisma.permission.findFirst({
      where: {
        module: input.module,
        section: null,
        resource: input.resource,
        action: input.action,
        scope: input.scope,
      },
      select: {
        id: true,
      },
    });

    if (permission) {
      return permission;
    }

    return this.prisma.permission.create({
      data: {
        module: input.module,
        section: null,
        resource: input.resource,
        action: input.action,
        scope: input.scope,
        inherited: true,
      },
      select: {
        id: true,
      },
    });
  }

  async listForAdministration() {
    const permissions = await this.prisma.permission.findMany({
      orderBy: [
        { module: 'asc' },
        { resource: 'asc' },
        { action: 'asc' },
        { scope: 'asc' },
      ],
      select: {
        id: true,
        module: true,
        section: true,
        resource: true,
        action: true,
        scope: true,
        inherited: true,
        rolePermissions: { select: { role: true }, orderBy: { role: 'asc' } },
        fieldPermissions: { select: { field: true, effect: true }, orderBy: { field: 'asc' } },
      },
    });
    return permissions.map((permission) => ({
      ...permission,
      registryDeclared: permission.resource === null || this.isDeclaredCapabilityInput(
        permission.module,
        permission.resource,
        permission.action,
        permission.scope,
      ),
    }));
  }

  async reconcileRegistryPermissionsInTransaction(
    tx: Prisma.TransactionClient,
  ): Promise<Array<{ id: string; module: string; resource: string; action: string; scope: string }>> {
    const declarations = this.registry.getAll().flatMap((resource) =>
      (resource.capabilities ?? []).flatMap((capability) =>
        capability.scopes.map((scope) => ({
          module: resource.module,
          resource: resource.name,
          action: capability.action,
          scope,
        })),
      ),
    );
    const persisted = await tx.permission.findMany({
      where: { resource: { not: null } },
      select: { module: true, resource: true, action: true, scope: true },
    });
    const existing = new Set(persisted.map((item) =>
      [item.module, item.resource, item.action, item.scope].join('|'),
    ));
    const created: Array<{ id: string; module: string; resource: string; action: string; scope: string }> = [];
    for (const declaration of declarations) {
      const key = [declaration.module, declaration.resource, declaration.action, declaration.scope].join('|');
      if (existing.has(key)) continue;
      const permission = await tx.permission.create({
        data: {
          module: declaration.module,
          section: null,
          resource: declaration.resource,
          action: declaration.action,
          scope: declaration.scope,
          inherited: true,
        },
        select: { id: true },
      });
      created.push({ id: permission.id, ...declaration });
      existing.add(key);
    }
    return created;
  }

  async getRegistryReconciliation() {
    const resources = this.registry.getAll();
    const persisted = await this.prisma.permission.findMany({
      where: { resource: { not: null } },
      select: {
        id: true,
        module: true,
        resource: true,
        action: true,
        scope: true,
        rolePermissions: { select: { role: true } },
        accessGrants: { select: { effect: true } },
      },
    });

    const declared: Array<{
      module: string;
      resource: string;
      action: string;
      scope: string;
      persisted: boolean;
      permissionId: string | null;
    }> = [];
    const declaredKeys = new Set<string>();

    for (const resource of resources) {
      for (const capability of resource.capabilities ?? []) {
        for (const scope of capability.scopes) {
          const key = [resource.module, resource.name, capability.action, scope].join("|");
          declaredKeys.add(key);
          const match = persisted.find((permission) =>
            permission.module === resource.module &&
            permission.resource === resource.name &&
            permission.action === capability.action &&
            permission.scope === scope,
          );
          declared.push({
            module: resource.module,
            resource: resource.name,
            action: capability.action,
            scope,
            persisted: Boolean(match),
            permissionId: match?.id ?? null,
          });
        }
      }
    }

    const stale = persisted
      .filter((permission) =>
        !declaredKeys.has(
          [permission.module, permission.resource, permission.action, permission.scope].join("|"),
        ),
      )
      .map((permission) => ({
        id: permission.id,
        module: permission.module,
        resource: permission.resource,
        action: permission.action,
        scope: permission.scope,
        assignedRoles: (permission.rolePermissions ?? []).map((item) => item.role),
        accessGrantCount: (permission.accessGrants ?? []).length,
        disposition: 'PRESERVE_UNTIL_REVIEW' as const,
      }));
    const coveredCount = declared.filter((item) => item.persisted).length;

    return {
      summary: {
        declaredCount: declared.length,
        persistedResourcePermissionCount: persisted.length,
        coveredCount,
        missingCount: declared.length - coveredCount,
        staleCount: stale.length,
      },
      declared,
      stale,
    };
  }

  private getDeclaredRoleGrantRows(): Array<{
    module: string;
    resource: string;
    action: string;
    scope: string;
    role: UserRole;
  }> {
    return this.registry.getAll().flatMap((resource) =>
      (resource.capabilities ?? []).flatMap((capability) =>
        Object.entries(capability.roleGrants ?? {}).flatMap(([scope, roles]) =>
          (roles ?? []).map((role) => ({ module: resource.module, resource: resource.name, action: capability.action, scope, role })),
        ),
      ),
    );
  }

  async getRegistryRoleGrantReconciliation() {
    const declarations = this.getDeclaredRoleGrantRows();
    const permissions = await this.prisma.permission.findMany({
      where: { resource: { not: null } },
      select: { id: true, module: true, resource: true, action: true, scope: true, rolePermissions: { select: { role: true } } },
    });
    const permissionByKey = new Map(permissions.map((permission) => [
      [permission.module, permission.resource, permission.action, permission.scope].join('|'), permission,
    ]));
    const expectedRolesByKey = new Map<string, Set<UserRole>>();
    for (const declaration of declarations) {
      const key = [declaration.module, declaration.resource, declaration.action, declaration.scope].join('|');
      const roles = expectedRolesByKey.get(key) ?? new Set<UserRole>();
      roles.add(declaration.role);
      expectedRolesByKey.set(key, roles);
    }
    const declared = declarations.map((declaration) => {
      const key = [declaration.module, declaration.resource, declaration.action, declaration.scope].join('|');
      const permission = permissionByKey.get(key);
      return { ...declaration, persisted: Boolean(permission?.rolePermissions.some((item) => item.role === declaration.role)), permissionId: permission?.id ?? null };
    });
    const managedKeys = new Set(expectedRolesByKey.keys());
    const stale = permissions.flatMap((permission) => {
      const key = [permission.module, permission.resource, permission.action, permission.scope].join('|');
      const expected = expectedRolesByKey.get(key);
      if (!expected) return [];
      return permission.rolePermissions.filter((item) => !expected.has(item.role)).map((item) => ({
        permissionId: permission.id, module: permission.module, resource: permission.resource,
        action: permission.action, scope: permission.scope, role: item.role,
        disposition: 'PRESERVE_UNTIL_REVIEW' as const,
      }));
    });
    const persistedRoleGrantCount = permissions
      .filter((permission) => managedKeys.has([permission.module, permission.resource, permission.action, permission.scope].join('|')))
      .reduce((total, permission) => total + permission.rolePermissions.length, 0);
    const coveredCount = declared.filter((item) => item.persisted).length;
    const missing = declared.filter((item) => !item.persisted);
    return {
      summary: { declaredRoleGrantCount: declarations.length, persistedRoleGrantCount, coveredCount, missingCount: missing.length, staleCount: stale.length },
      declared, missing, stale,
    };
  }

  async reconcileRegistryRoleGrantsInTransaction(tx: Prisma.TransactionClient): Promise<Array<{
    id: string; permissionId: string; module: string; resource: string; action: string; scope: string; role: UserRole;
  }>> {
    const declarations = this.getDeclaredRoleGrantRows();
    const permissions = await tx.permission.findMany({
      where: { resource: { not: null } },
      select: { id: true, module: true, resource: true, action: true, scope: true, rolePermissions: { select: { role: true } } },
    });
    const permissionByKey = new Map(permissions.map((permission) => [
      [permission.module, permission.resource, permission.action, permission.scope].join('|'), permission,
    ]));
    const created: Array<{ id: string; permissionId: string; module: string; resource: string; action: string; scope: string; role: UserRole }> = [];
    for (const declaration of declarations) {
      const key = [declaration.module, declaration.resource, declaration.action, declaration.scope].join('|');
      const permission = permissionByKey.get(key);
      if (!permission) throw new Error('Missing Registry permission record for ' + key + '; reconcile permission declarations first.');
      if (permission.rolePermissions.some((item) => item.role === declaration.role)) continue;
      const rolePermission = await tx.rolePermission.create({ data: { permissionId: permission.id, role: declaration.role }, select: { id: true } });
      created.push({ id: rolePermission.id, permissionId: permission.id, ...declaration });
      permission.rolePermissions.push({ role: declaration.role });
    }
    return created;
  }

  async reconcileRolePermissions(
    permissionId: string,
    roles: UserRole[],
  ): Promise<void> {
    for (const role of roles) {
      const existingRolePermission =
        await this.prisma.rolePermission.findFirst({
          where: {
            role,
            permissionId,
          },
          select: {
            id: true,
          },
        });

      if (!existingRolePermission) {
        await this.prisma.rolePermission.create({
          data: {
            role,
            permissionId,
          },
        });
      }
    }
  }
}
