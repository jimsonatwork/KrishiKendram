import { AuthorityTier, UserRole } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import { SuperAdminControlController } from './super-admin-control.controller';

describe('SuperAdminControlController module lifecycle governance', () => {
  let controller: SuperAdminControlController;
  const prisma = {
    user: { findUnique: jest.fn() },
    permission: { findMany: jest.fn() },
    rolePermission: { findMany: jest.fn(), deleteMany: jest.fn(), createMany: jest.fn() },
  };
  const registry = {
    getAllModules: jest.fn(() => [{ id: 'farms', name: 'Farms', lifecycle: 'ACTIVE' }]),
    getAll: jest.fn(() => [{ name: 'farm', module: 'farms' }]),
    getModule: jest.fn((id: string) => id === 'farms' ? { id: 'farms' } : undefined),
    get: jest.fn((name: string) => name === 'farm' ? { module: 'farms', capabilities: [{ action: 'READ', scopes: ['OWN'] }, { action: 'CREATE', scopes: ['OWN'] }] } : undefined),
  };
  const authorization = { assertCan: jest.fn().mockResolvedValue({ allowed: true }) };
  const godConfiguration = { listPendingApprovals: jest.fn().mockResolvedValue([{ id: 'approval-1' }]), decideApproval: jest.fn().mockResolvedValue({ approval: { id: 'approval-1', status: 'APPROVED' } }) };
  const audit = { createInTransaction: jest.fn().mockResolvedValue({ id: 'audit-1' }) };
  const lifecycle = {
    getStatus: jest.fn(() => ({ moduleId: 'farms', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] })),
    getHistory: jest.fn().mockResolvedValue([]),
    updateLifecycle: jest.fn().mockResolvedValue({ id: 'farms', lifecycle: 'DISABLED', version: 2 }),
    rollbackLifecycle: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue({
      role: UserRole.ADMIN,
      authorityTier: AuthorityTier.ADMINISTRATIVE,
      status: 'ACTIVE',
    });
    controller = new SuperAdminControlController(
      prisma as any,
      registry as any,
      lifecycle as any,
      {} as any,
      audit as any,
      {} as any,
      authorization as any,
      godConfiguration as any,
    );
  });

  it('allows an independent Super Admin to inspect pending God configuration approvals', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      role: UserRole.SUPER_ADMIN, authorityTier: AuthorityTier.ADMINISTRATIVE, status: 'ACTIVE',
    });
    await expect(controller.governanceApprovals({ user: { userId: 'super-2', role: UserRole.SUPER_ADMIN } } as any))
      .resolves.toEqual([{ id: 'approval-1' }]);
    expect(godConfiguration.listPendingApprovals).toHaveBeenCalledTimes(1);
  });

  it('forwards the independent approval decision reason and authenticated actor', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      role: UserRole.SUPER_ADMIN, authorityTier: AuthorityTier.ADMINISTRATIVE, status: 'ACTIVE',
    });
    await expect(controller.decideGovernanceApproval(
      'approval-1',
      { decision: 'APPROVE', reason: 'Independent review completed and accepted' },
      { user: { userId: 'super-2', role: UserRole.SUPER_ADMIN } } as any,
    )).resolves.toMatchObject({ approval: { status: 'APPROVED' } });
    expect(godConfiguration.decideApproval).toHaveBeenCalledWith(
      'approval-1', 'super-2', 'APPROVE', 'Independent review completed and accepted',
    );
  });

  it('allows an active Admin to inspect module controls and resources', async () => {
    await expect(controller.modules({ user: { userId: 'admin-1', role: UserRole.ADMIN } }))
      .resolves.toMatchObject({
        modules: [{ id: 'farms' }],
        statuses: [{ moduleId: 'farms', operational: true }],
        resources: [{ name: 'farm' }],
      });
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({
      module: 'platform', resource: 'moduleLifecycle', action: 'READ',
    }));
  });

  it('allows an active Admin to disable a module with an audited reason', async () => {
    const request = {
      user: { userId: 'admin-1', role: UserRole.ADMIN },
      ip: '127.0.0.1',
      headers: { 'user-agent': 'gate1-test' },
    };
    await expect(controller.updateModuleLifecycle(
      'farms',
      { lifecycle: 'DISABLED', reason: 'Pause the farms workspace for maintenance' },
      request,
    )).resolves.toMatchObject({ lifecycle: 'DISABLED', version: 2 });
    expect(lifecycle.updateLifecycle).toHaveBeenCalledWith(
      'farms',
      'DISABLED',
      'admin-1',
      'Pause the farms workspace for maintenance',
      { ipAddress: '127.0.0.1', userAgent: 'gate1-test' },
    );
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({
      module: 'platform', resource: 'moduleLifecycle', action: 'UPDATE',
    }));
  });

  it('allows an active Admin to roll back to a recorded non-deprecated state', async () => {
    lifecycle.getHistory.mockResolvedValueOnce([{
      id: 'audit-v4',
      metadata: { version: 4, from: 'ACTIVE', to: 'DISABLED' },
    }]);
    lifecycle.rollbackLifecycle.mockResolvedValueOnce({ id: 'farms', lifecycle: 'ACTIVE', version: 5 });
    await expect(controller.rollbackModuleLifecycle(
      'farms',
      '4',
      { reason: 'Restore the previous working module state' },
      { user: { userId: 'admin-1', role: UserRole.ADMIN } },
    )).resolves.toMatchObject({ lifecycle: 'ACTIVE', version: 5 });
    expect(lifecycle.rollbackLifecycle).toHaveBeenCalledWith(
      'farms',
      4,
      'admin-1',
      'Restore the previous working module state',
      { ipAddress: undefined, userAgent: null },
    );
  });

  it('reserves module deprecation for Super Admin or God Mode', async () => {
    await expect(controller.updateModuleLifecycle(
      'farms',
      { lifecycle: 'DEPRECATED', reason: 'Retire this module after migration' },
      { user: { userId: 'admin-1', role: UserRole.ADMIN } },
    )).rejects.toThrow('Only Super Admin or God Mode may deprecate a module.');
    expect(lifecycle.updateLifecycle).not.toHaveBeenCalled();
  });

  it('rejects inactive administrators', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      role: UserRole.ADMIN,
      authorityTier: AuthorityTier.ADMINISTRATIVE,
      status: 'SUSPENDED',
    });
    await expect(controller.modules({ user: { userId: 'admin-1', role: UserRole.ADMIN } }))
      .rejects.toThrow(ForbiddenException);
  });

  it('requires a reason and reserves Super Admin role changes for God Mode root', async () => {
    const request = { user: { userId: 'super-1', role: UserRole.SUPER_ADMIN } };
    await expect(controller.setRolePermissions('FARMER', { permissionIds: [] }, request))
      .rejects.toThrow('A meaningful permission-change reason');
    await expect(controller.setRolePermissions('SUPER_ADMIN', { permissionIds: [], reason: 'Root change review' }, request))
      .rejects.toThrow('God Mode root-only');
    expect((prisma as any)[String.fromCharCode(36) + 'transaction']).toBeUndefined();
  });

  it('changes only declared role permissions, preserves stale grants, and audits in the same transaction', async () => {
    const tx = {
      permission: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'permission-new', module: 'farms', resource: 'farm', action: 'CREATE', scope: 'OWN' },
        ]),
      },
      rolePermission: {
        findMany: jest.fn().mockResolvedValue([
          { permissionId: 'permission-old', permission: { module: 'farms', resource: 'farm', action: 'READ', scope: 'OWN' } },
          { permissionId: 'permission-stale', permission: { module: 'retired', resource: 'legacy', action: 'READ', scope: 'OWN' } },
        ]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const transactionKey = String.fromCharCode(36) + 'transaction';
    (prisma as any)[transactionKey] = jest.fn(async (work: (client: typeof tx) => Promise<unknown>) => work(tx));

    await expect(controller.setRolePermissions(
      'FARMER',
      { permissionIds: ['permission-new'], reason: 'Grant crop creation to farmer users' },
      { user: { userId: 'super-1', role: UserRole.SUPER_ADMIN } },
    )).resolves.toMatchObject({
      role: UserRole.FARMER,
      permissionIds: ['permission-new', 'permission-stale'],
      addedCount: 1,
      removedCount: 1,
      stalePreservedIds: ['permission-stale'],
    });

    expect(tx.rolePermission.deleteMany).toHaveBeenCalledWith({
      where: { role: UserRole.FARMER, permissionId: { in: ['permission-old'] } },
    });
    expect(tx.rolePermission.createMany).toHaveBeenCalledWith({
      data: [{ role: UserRole.FARMER, permissionId: 'permission-new' }],
      skipDuplicates: true,
    });
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      actorId: 'super-1',
      action: 'UPDATE_ROLE_PERMISSIONS',
      metadata: expect.objectContaining({ reason: 'Grant crop creation to farmer users', stalePreservedIds: ['permission-stale'] }),
    }));
  });

  it('rejects ordinary users from platform module controls', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      role: UserRole.FARMER,
      authorityTier: AuthorityTier.ADMINISTRATIVE,
      status: 'ACTIVE',
    });
    await expect(controller.modules({ user: { userId: 'farmer-1', role: UserRole.FARMER } }))
      .rejects.toThrow(ForbiddenException);
  });
});
