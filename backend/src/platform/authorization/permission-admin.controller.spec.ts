import { AuthorityTier, Prisma, UserRole } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import { PermissionAdminController } from './permission-admin.controller';

describe('PermissionAdminController Registry reconciliation', () => {
  const permissions = {
    getRegistryReconciliation: jest.fn(),
    reconcileRegistryPermissionsInTransaction: jest.fn(),
    getRegistryRoleGrantReconciliation: jest.fn(),
    reconcileRegistryRoleGrantsInTransaction: jest.fn(),
    listForAdministration: jest.fn(),
  };
  const prisma = {
    user: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };
  const audit = { createInTransaction: jest.fn() };
  let controller: PermissionAdminController;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue({
      role: UserRole.ADMIN,
      authorityTier: AuthorityTier.ADMINISTRATIVE,
      status: 'ACTIVE',
    });
    controller = new PermissionAdminController(
      permissions as any,
      prisma as any,
      audit as any,
      {} as any,
    );
  });

  it('allows an active Admin to create missing declarations without changing grants or deleting stale records', async () => {
    const before = {
      summary: { declaredCount: 4, persistedResourcePermissionCount: 2, coveredCount: 2, missingCount: 2, staleCount: 1 },
      declared: [],
      stale: [{ id: 'legacy-1', module: 'farms', resource: 'farmRecord', action: 'UPDATE', scope: 'OWN', assignedRoles: ['FARMER'], accessGrantCount: 0 }],
    };
    const after = {
      summary: { declaredCount: 4, persistedResourcePermissionCount: 4, coveredCount: 4, missingCount: 0, staleCount: 1 },
      declared: [],
      stale: before.stale,
    };
    const created = [{ id: 'p1', module: 'reports', resource: 'farmReport', action: 'EXPORT', scope: 'OWN' }];
    const tx = { permission: { create: jest.fn() } };
    permissions.getRegistryReconciliation.mockResolvedValueOnce(before).mockResolvedValueOnce(after);
    permissions.reconcileRegistryPermissionsInTransaction.mockResolvedValue(created);
    prisma.$transaction.mockImplementation(async (callback: (client: unknown) => unknown) => callback(tx));

    const result = await controller.reconcileRegistryPermissions(
      { reason: 'Align missing reports export permissions' },
      {
        user: { userId: 'admin-1', role: UserRole.ADMIN },
        ip: '127.0.0.1',
        headers: { 'user-agent': 'permission-test' },
      } as any,
    );

    expect(result).toMatchObject({
      actorRole: UserRole.ADMIN,
      createdCount: 1,
      roleGrantsChanged: 0,
      stalePreservedCount: 1,
    });
    expect(permissions.reconcileRegistryPermissionsInTransaction).toHaveBeenCalledWith(tx);
    expect(audit.createInTransaction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        actorId: 'admin-1',
        action: 'RECONCILE_REGISTRY_PERMISSIONS',
        metadata: expect.objectContaining({
          createdCount: 1,
          roleGrantsChanged: 0,
          stalePreserved: ['legacy-1'],
        }),
      }),
    );
  });

  it('adds only missing Registry-declared role grants and preserves all existing grants', async () => {
    const stale = [{ permissionId: 'p1', module: 'marketplace', resource: 'marketplaceOrder', action: 'CREATE', scope: 'OWN', role: UserRole.AUDITOR, disposition: 'PRESERVE_UNTIL_REVIEW' }];
    const before = { summary: { declaredRoleGrantCount: 2, persistedRoleGrantCount: 1, coveredCount: 1, missingCount: 1, staleCount: 1 }, declared: [], missing: [], stale };
    const after = { summary: { declaredRoleGrantCount: 2, persistedRoleGrantCount: 2, coveredCount: 2, missingCount: 0, staleCount: 1 }, declared: [], missing: [], stale };
    const created = [{ id: 'rp-1', permissionId: 'p1', module: 'marketplace', resource: 'marketplaceOrder', action: 'CREATE', scope: 'OWN', role: UserRole.MERCHANT }];
    const tx = { rolePermission: { create: jest.fn() } };
    permissions.getRegistryRoleGrantReconciliation.mockResolvedValueOnce(before).mockResolvedValueOnce(after);
    permissions.reconcileRegistryRoleGrantsInTransaction.mockResolvedValue(created);
    prisma.$transaction.mockImplementation(async (callback: (client: unknown) => unknown) => callback(tx));

    const result = await controller.reconcileRegistryRoleGrants(
      { reason: 'Enable cross-sector Marketplace participant roles' },
      { user: { userId: 'admin-1', role: UserRole.ADMIN }, ip: '127.0.0.1', headers: { 'user-agent': 'role-grant-test' } } as any,
    );

    expect(result).toMatchObject({ actorRole: UserRole.ADMIN, createdCount: 1, removedCount: 0, stalePreservedCount: 1 });
    expect(permissions.reconcileRegistryRoleGrantsInTransaction).toHaveBeenCalledWith(tx);
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      actorId: 'admin-1', action: 'RECONCILE_REGISTRY_ROLE_GRANTS',
      metadata: expect.objectContaining({ createdCount: 1, removedCount: 0, stalePreserved: stale }),
    }));
  });

  it('requires a meaningful reason before reconciling role grants', async () => {
    await expect(controller.reconcileRegistryRoleGrants(
      { reason: 'no' },
      { user: { userId: 'admin-1', role: UserRole.ADMIN } } as any,
    )).rejects.toThrow(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires a meaningful reason before opening a reconciliation transaction', async () => {
    await expect(controller.reconcileRegistryPermissions(
      { reason: 'no' },
      { user: { userId: 'admin-1', role: UserRole.ADMIN } } as any,
    )).rejects.toThrow(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects non-platform users', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      role: UserRole.FARMER,
      authorityTier: AuthorityTier.ADMINISTRATIVE,
      status: 'ACTIVE',
    });
    await expect(controller.reconcileRegistryPermissions(
      { reason: 'Reconcile missing declarations' },
      { user: { userId: 'farmer-1', role: UserRole.FARMER } } as any,
    )).rejects.toThrow(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires a meaningful reason for access-matrix setting changes', async () => {
    await expect(controller.setAccessMatrixSettings(
      { enabled: true, reason: 'no' },
      { user: { userId: 'admin-1', role: UserRole.ADMIN }, headers: {} } as any,
    )).rejects.toThrow(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('commits access-matrix settings and actor-attributed audit in one transaction', async () => {
    const tx = {
      systemSetting: {
        findUnique: jest.fn().mockResolvedValue({ value: { enabled: false } }),
        upsert: jest.fn().mockResolvedValue({ id: 'platform-access-matrix-enabled' }),
      },
    };
    prisma.$transaction.mockImplementation(async (callback: (client: unknown) => unknown, options: unknown) => callback(tx));

    const result = await controller.setAccessMatrixSettings(
      { enabled: true, reason: 'Enable access matrix for Admin review' },
      { user: { userId: 'admin-1', role: UserRole.ADMIN }, headers: { 'user-agent': 'admin-test' }, ip: '127.0.0.1' } as any,
    );

    expect(result).toEqual({ enabled: true });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(tx.systemSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ key: 'platform.accessMatrix.enabled' }),
      update: expect.objectContaining({ category: 'authorization' }),
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      actorId: 'admin-1',
      action: 'TOGGLE_USER_ACCESS_MATRIX',
      metadata: expect.objectContaining({ previous: { enabled: false }, enabled: true, reason: 'Enable access matrix for Admin review' }),
    }));
  });
});
