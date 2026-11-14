import { UserRole } from '@prisma/client';

import { PermissionService } from './permission.service';
import { RegistryService } from '../registry/registry.service';

describe('PermissionService', () => {
  const prisma = {
    permission: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    rolePermission: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };

  const registry = {
    get: jest.fn(),
    getAll: jest.fn(),
  };

  let service: PermissionService;

  beforeEach(() => {
    jest.clearAllMocks();

    registry.get.mockReturnValue({
      name: 'crop',
      module: 'farms',
      capabilities: [
        {
          action: 'READ',
          scopes: ['FARM', 'GLOBAL'],
        },
      ],
    });

    service = new PermissionService(
      prisma as never,
      registry as never,
    );
  });

  describe('findForAuthorization', () => {
    const authorizationInput = {
      module: 'farms',
      section: 'production',
      resource: 'crop',
      action: 'READ',
      role: UserRole.FARMER,
      userId: 'user-1',
    };

    it('loads resource-specific permissions with role and grant context', async () => {
      const permissions = [
        {
          id: 'permission-resource',
          module: 'farms',
          section: 'production',
          resource: 'crop',
          action: 'READ',
          scope: 'FARM',
          rolePermissions: [{ role: UserRole.FARMER }],
          accessGrants: [],
        },
      ];

      prisma.permission.findMany.mockResolvedValue(permissions);

      await expect(
        service.findForAuthorization(authorizationInput),
      ).resolves.toEqual(permissions);

      expect(prisma.permission.findMany).toHaveBeenCalledWith({
        where: {
          action: 'READ',
          OR: [
            {
              module: 'farms',
              section: 'production',
              resource: 'crop',
            },
            {
              module: 'farms',
              section: 'production',
              resource: null,
            },
            {
              module: 'farms',
              section: null,
              resource: null,
            },
          ],
        },
        include: {
          rolePermissions: {
            where: {
              role: UserRole.FARMER,
            },
          },
          accessGrants: {
            where: {
              OR: [
                { userId: 'user-1' },
                { userId: null },
              ],
            },
          },
        },
      });
    });

    it('preserves the authorization specificity fallback candidates', async () => {
      prisma.permission.findMany.mockResolvedValue([]);

      await service.findForAuthorization({
        ...authorizationInput,
        section: 'operations',
        resource: 'asset',
      });

      expect(prisma.permission.findMany.mock.calls[0][0].where.OR).toEqual([
        {
          module: 'farms',
          section: 'operations',
          resource: 'asset',
        },
        {
          module: 'farms',
          section: 'operations',
          resource: null,
        },
        {
          module: 'farms',
          section: null,
          resource: null,
        },
      ]);
    });

    it('filters role permissions to the requesting role', async () => {
      prisma.permission.findMany.mockResolvedValue([]);

      await service.findForAuthorization({
        ...authorizationInput,
        role: UserRole.ADMIN,
      });

      expect(
        prisma.permission.findMany.mock.calls[0][0].include.rolePermissions,
      ).toEqual({
        where: {
          role: UserRole.ADMIN,
        },
      });
    });

    it('loads only user-specific and global access grants', async () => {
      prisma.permission.findMany.mockResolvedValue([]);

      await service.findForAuthorization(authorizationInput);

      expect(
        prisma.permission.findMany.mock.calls[0][0].include.accessGrants,
      ).toEqual({
        where: {
          OR: [
            { userId: 'user-1' },
            { userId: null },
          ],
        },
      });
    });

    it('returns persisted permission records without evaluating authorization', async () => {
      const permissions = [
        {
          id: 'permission-record',
          module: 'farms',
          section: null,
          resource: 'crop',
          action: 'READ',
          scope: 'GLOBAL',
          rolePermissions: [],
          accessGrants: [],
        },
      ];

      prisma.permission.findMany.mockResolvedValue(permissions);

      await expect(
        service.findForAuthorization(authorizationInput),
      ).resolves.toEqual(permissions);

      expect(prisma.permission.findMany).toHaveBeenCalledTimes(1);
    });

    it('returns an empty collection when no permission matches', async () => {
      prisma.permission.findMany.mockResolvedValue([]);

      await expect(
        service.findForAuthorization(authorizationInput),
      ).resolves.toEqual([]);
    });


    it('keeps a resource permission only when its capability is declared by the registry', async () => {
      const permissions = [
        {
          id: 'declared',
          module: 'farms',
          section: null,
          resource: 'crop',
          action: 'READ',
          scope: 'FARM',
          rolePermissions: [{ role: UserRole.FARMER }],
          accessGrants: [],
        },
        {
          id: 'undeclared-scope',
          module: 'farms',
          section: null,
          resource: 'crop',
          action: 'READ',
          scope: 'OWN',
          rolePermissions: [{ role: UserRole.FARMER }],
          accessGrants: [],
        },
        {
          id: 'wrong-module',
          module: 'other-module',
          section: null,
          resource: 'crop',
          action: 'READ',
          scope: 'FARM',
          rolePermissions: [{ role: UserRole.FARMER }],
          accessGrants: [],
        },
      ];

      prisma.permission.findMany.mockResolvedValue(permissions);

      registry.get.mockReturnValue({
        name: 'crop',
        module: 'farms',
        capabilities: [
          {
            action: 'READ',
            scopes: ['FARM', 'GLOBAL'],
          },
        ],
      });

      await expect(
        service.findForAuthorization(authorizationInput),
      ).resolves.toEqual([permissions[0]]);

      expect(registry.get).toHaveBeenCalledWith('crop');
    });

    it('fails closed when a resource permission has no registry definition', async () => {
      const permission = {
        id: 'undeclared-resource',
        module: 'farms',
        section: null,
        resource: 'unknown-resource',
        action: 'READ',
        scope: 'FARM',
        rolePermissions: [{ role: UserRole.FARMER }],
        accessGrants: [],
      };

      prisma.permission.findMany.mockResolvedValue([permission]);
      registry.get.mockReturnValue(undefined);

      await expect(
        service.findForAuthorization({
          ...authorizationInput,
          resource: 'unknown-resource',
        }),
      ).resolves.toEqual([]);

      expect(registry.get).toHaveBeenCalledWith('unknown-resource');
    });

    it('preserves wildcard permissions without requiring a resource capability', async () => {
      const permission = {
        id: 'wildcard',
        module: 'farms',
        section: null,
        resource: null,
        action: 'READ',
        scope: 'GLOBAL',
        rolePermissions: [{ role: UserRole.ADMIN }],
        accessGrants: [],
      };

      prisma.permission.findMany.mockResolvedValue([permission]);

      await expect(
        service.findForAuthorization({
          ...authorizationInput,
          role: UserRole.ADMIN,
        }),
      ).resolves.toEqual([permission]);

      expect(registry.get).not.toHaveBeenCalled();
    });

    it('fails closed when the registry resource belongs to another module', async () => {
      const permission = {
        id: 'wrong-module',
        module: 'wrong-module',
        section: null,
        resource: 'crop',
        action: 'READ',
        scope: 'FARM',
        rolePermissions: [{ role: UserRole.FARMER }],
        accessGrants: [],
      };

      prisma.permission.findMany.mockResolvedValue([permission]);

      registry.get.mockReturnValue({
        name: 'crop',
        module: 'farms',
        capabilities: [
          {
            action: 'READ',
            scopes: ['FARM'],
          },
        ],
      });

      await expect(
        service.findForAuthorization(authorizationInput),
      ).resolves.toEqual([]);
    });
  });

  describe('ensurePermission', () => {
    it('returns an existing permission without creating another row', async () => {
      prisma.permission.findFirst.mockResolvedValue({ id: 'permission-1' });

      await expect(
        service.ensurePermission({
          module: 'farms',
          resource: 'crop',
          action: 'READ',
          scope: 'GLOBAL',
        }),
      ).resolves.toEqual({ id: 'permission-1' });

      expect(prisma.permission.findFirst).toHaveBeenCalledWith({
        where: {
          module: 'farms',
          section: null,
          resource: 'crop',
          action: 'READ',
          scope: 'GLOBAL',
        },
        select: {
          id: true,
        },
      });

      expect(prisma.permission.create).not.toHaveBeenCalled();
    });

    it('creates the permission when it does not already exist', async () => {
      registry.get.mockReturnValue({
        name: 'crop',
        module: 'farms',
        capabilities: [
          {
            action: 'CREATE',
            scopes: ['FARM'],
          },
        ],
      });

      prisma.permission.findFirst.mockResolvedValue(null);
      prisma.permission.create.mockResolvedValue({ id: 'permission-2' });

      await expect(
        service.ensurePermission({
          module: 'farms',
          resource: 'crop',
          action: 'CREATE',
          scope: 'FARM',
        }),
      ).resolves.toEqual({ id: 'permission-2' });

      expect(prisma.permission.create).toHaveBeenCalledWith({
        data: {
          module: 'farms',
          section: null,
          resource: 'crop',
          action: 'CREATE',
          scope: 'FARM',
          inherited: true,
        },
        select: {
          id: true,
        },
      });
    });

    it('fails closed before reading persistence when the capability is undeclared', async () => {
      await expect(
        service.ensurePermission({
          module: 'farms',
          resource: 'crop',
          action: 'DELETE',
          scope: 'FARM',
        }),
      ).rejects.toThrow(
        'Undeclared Registry capability: farms/crop/DELETE/FARM',
      );

      expect(registry.get).toHaveBeenCalledWith('crop');
      expect(prisma.permission.findFirst).not.toHaveBeenCalled();
      expect(prisma.permission.create).not.toHaveBeenCalled();
    });

    it('fails closed when the resource belongs to another module', async () => {
      registry.get.mockReturnValue({
        name: 'crop',
        module: 'other-module',
        capabilities: [
          {
            action: 'CREATE',
            scopes: ['FARM'],
          },
        ],
      });

      await expect(
        service.ensurePermission({
          module: 'farms',
          resource: 'crop',
          action: 'CREATE',
          scope: 'FARM',
        }),
      ).rejects.toThrow(
        'Undeclared Registry capability: farms/crop/CREATE/FARM',
      );

      expect(prisma.permission.findFirst).not.toHaveBeenCalled();
      expect(prisma.permission.create).not.toHaveBeenCalled();
    });
  });

  describe('reconcileRegistryPermissionsInTransaction', () => {
    it('creates only missing declared permission records and never assigns roles', async () => {
      registry.getAll.mockReturnValue([
        {
          name: 'farmReport',
          module: 'reports',
          capabilities: [
            { action: 'READ', scopes: ['OWN', 'FARM'] },
            { action: 'EXPORT', scopes: ['OWN', 'FARM'] },
          ],
        },
      ]);
      const tx = {
        permission: {
          findMany: jest.fn().mockResolvedValue([
            { module: 'reports', resource: 'farmReport', action: 'READ', scope: 'OWN' },
            { module: 'reports', resource: 'farmReport', action: 'READ', scope: 'FARM' },
          ]),
          create: jest.fn()
            .mockResolvedValueOnce({ id: 'export-own' })
            .mockResolvedValueOnce({ id: 'export-farm' }),
        },
      };

      const created = await service.reconcileRegistryPermissionsInTransaction(tx as any);

      expect(created).toEqual([
        { id: 'export-own', module: 'reports', resource: 'farmReport', action: 'EXPORT', scope: 'OWN' },
        { id: 'export-farm', module: 'reports', resource: 'farmReport', action: 'EXPORT', scope: 'FARM' },
      ]);
      expect(tx.permission.create).toHaveBeenCalledTimes(2);
      expect(prisma.rolePermission.create).not.toHaveBeenCalled();
    });
  });

  describe('Registry role-grant reconciliation', () => {
    it('reports missing declared role grants and preserves extra grants for review', async () => {
      registry.getAll.mockReturnValue([{
        name: 'marketplaceOrder', module: 'marketplace', capabilities: [{
          action: 'CREATE', scopes: ['OWN'], roleGrants: { OWN: [UserRole.BUYER, UserRole.MERCHANT] },
        }],
      }]);
      prisma.permission.findMany.mockResolvedValue([{
        id: 'order-create-own', module: 'marketplace', resource: 'marketplaceOrder', action: 'CREATE', scope: 'OWN',
        rolePermissions: [{ role: UserRole.BUYER }, { role: UserRole.AUDITOR }],
      }]);

      const result = await service.getRegistryRoleGrantReconciliation();

      expect(result.summary).toEqual({ declaredRoleGrantCount: 2, persistedRoleGrantCount: 2, coveredCount: 1, missingCount: 1, staleCount: 1 });
      expect(result.missing).toMatchObject([{ role: UserRole.MERCHANT, persisted: false, permissionId: 'order-create-own' }]);
      expect(result.stale).toMatchObject([{ role: UserRole.AUDITOR, disposition: 'PRESERVE_UNTIL_REVIEW' }]);
    });

    it('creates only missing declared role grants inside the supplied transaction', async () => {
      registry.getAll.mockReturnValue([{
        name: 'marketplaceOrder', module: 'marketplace', capabilities: [{
          action: 'CREATE', scopes: ['OWN'], roleGrants: { OWN: [UserRole.BUYER, UserRole.MERCHANT] },
        }],
      }]);
      const tx = {
        permission: { findMany: jest.fn().mockResolvedValue([{
          id: 'order-create-own', module: 'marketplace', resource: 'marketplaceOrder', action: 'CREATE', scope: 'OWN',
          rolePermissions: [{ role: UserRole.BUYER }],
        }]) },
        rolePermission: { create: jest.fn().mockResolvedValue({ id: 'role-grant-merchant' }) },
      };

      const created = await service.reconcileRegistryRoleGrantsInTransaction(tx as any);

      expect(created).toEqual([{
        id: 'role-grant-merchant', permissionId: 'order-create-own', module: 'marketplace',
        resource: 'marketplaceOrder', action: 'CREATE', scope: 'OWN', role: UserRole.MERCHANT,
      }]);
      expect(tx.rolePermission.create).toHaveBeenCalledTimes(1);
      expect(tx.rolePermission.create).toHaveBeenCalledWith({
        data: { permissionId: 'order-create-own', role: UserRole.MERCHANT }, select: { id: true },
      });
    });

    it('fails closed when a declared role grant has no persisted permission row', async () => {
      registry.getAll.mockReturnValue([{
        name: 'marketplaceOrder', module: 'marketplace', capabilities: [{
          action: 'CREATE', scopes: ['OWN'], roleGrants: { OWN: [UserRole.BUYER] },
        }],
      }]);
      const tx = { permission: { findMany: jest.fn().mockResolvedValue([]) }, rolePermission: { create: jest.fn() } };
      await expect(service.reconcileRegistryRoleGrantsInTransaction(tx as any)).rejects.toThrow('reconcile permission declarations first');
      expect(tx.rolePermission.create).not.toHaveBeenCalled();
    });
  });

  describe('reconcileRolePermissions', () => {
    it('does not create a duplicate role permission', async () => {
      prisma.rolePermission.findFirst.mockResolvedValue({
        id: 'role-permission-1',
      });

      await service.reconcileRolePermissions('permission-1', [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
      ]);

      expect(prisma.rolePermission.findFirst).toHaveBeenCalledTimes(2);
      expect(prisma.rolePermission.create).not.toHaveBeenCalled();
    });

    it('creates missing role permissions only', async () => {
      prisma.rolePermission.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'existing-role-permission' });

      prisma.rolePermission.create.mockResolvedValue({
        id: 'created-role-permission',
      });

      await service.reconcileRolePermissions('permission-1', [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
      ]);

      expect(prisma.rolePermission.create).toHaveBeenCalledTimes(1);
      expect(prisma.rolePermission.create).toHaveBeenCalledWith({
        data: {
          role: UserRole.SUPER_ADMIN,
          permissionId: 'permission-1',
        },
      });
    });
  });

  describe('listForAdministration', () => {
    it('marks stale persisted permissions as inactive without removing their audit evidence', async () => {
      prisma.permission.findMany.mockResolvedValue([
        { id: 'declared', module: 'farms', section: null, resource: 'crop', action: 'READ', scope: 'FARM', inherited: true, rolePermissions: [], fieldPermissions: [] },
        { id: 'stale', module: 'farms', section: null, resource: 'farmRecord', action: 'DELETE', scope: 'FARM', inherited: true, rolePermissions: [{ role: UserRole.FARMER }], fieldPermissions: [] },
        { id: 'wildcard', module: 'platform', section: null, resource: null, action: 'READ', scope: 'GLOBAL', inherited: false, rolePermissions: [], fieldPermissions: [] },
      ]);
      registry.get
        .mockReturnValueOnce({ name: 'crop', module: 'farms', capabilities: [{ action: 'READ', scopes: ['FARM'] }] })
        .mockReturnValueOnce(undefined);

      const result = await service.listForAdministration();

      expect(result.map((item) => [item.id, item.registryDeclared])).toEqual([
        ['declared', true],
        ['stale', false],
        ['wildcard', true],
      ]);
      expect(result[1].rolePermissions).toEqual([{ role: UserRole.FARMER }]);
    });
  });

  describe('getRegistryReconciliation', () => {
    it('reports declared coverage and stale persisted permissions', async () => {
      registry.getAll.mockReturnValue([
        {
          name: 'farm',
          module: 'farms',
          capabilities: [
            { action: 'READ', scopes: ['OWN', 'FARM'] },
            { action: 'CREATE', scopes: ['FARM'] },
          ],
        },
      ]);
      prisma.permission.findMany.mockResolvedValue([
        { id: 'permission-read-own', module: 'farms', resource: 'farm', action: 'READ', scope: 'OWN' },
        { id: 'permission-stale', module: 'farms', resource: 'farm', action: 'DELETE', scope: 'FARM' },
      ]);

      const result = await service.getRegistryReconciliation();

      expect(result.summary).toEqual({
        declaredCount: 3,
        persistedResourcePermissionCount: 2,
        coveredCount: 1,
        missingCount: 2,
        staleCount: 1,
      });
      expect(result.stale).toHaveLength(1);
      expect(result.declared.find((item) => item.action === 'READ' && item.scope === 'OWN')).toMatchObject({
        persisted: true,
        permissionId: 'permission-read-own',
      });
    });
  });
});
