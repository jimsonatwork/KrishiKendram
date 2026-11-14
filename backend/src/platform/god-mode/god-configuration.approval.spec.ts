import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GodConfigurationService } from './god-configuration.service';

describe('GodConfigurationService independent approval workflow', () => {
  let service: GodConfigurationService;
  let tx: any;
  let prisma: any;
  let audit: any;
  const config = {
    id: 'config-1', stableId: 'runtime.application', editable: true,
    approvalRequired: true, lifecycle: 'ACTIVE', snapshotBeforeChange: true,
    version: 4, currentValue: { enabled: false },
  };
  const approval = {
    id: 'approval-1', configurationId: 'config-1', stableId: 'runtime.application',
    action: 'UPDATE', requestedVersion: 4, proposedValue: { enabled: true },
    reason: 'Enable after maintenance approval', requestedById: 'god-1',
    status: 'PENDING', expiresAt: new Date(Date.now() + 3600000), configuration: config,
  };

  beforeEach(() => {
    tx = {
      godConfiguration: {
        findUnique: jest.fn().mockResolvedValue(config),
        update: jest.fn().mockResolvedValue({ ...config, version: 5, currentValue: { enabled: true } }),
      },
      godConfigurationSnapshot: {
        findFirst: jest.fn().mockResolvedValue({ value: { enabled: true } }),
        create: jest.fn().mockResolvedValue({ id: 'snapshot-1' }),
      },
      godConfigurationApproval: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(approval),
        create: jest.fn().mockResolvedValue(approval),
        update: jest.fn().mockImplementation(({ data }) => Promise.resolve({ ...approval, ...data })),
        findMany: jest.fn().mockResolvedValue([approval]),
      },
      user: {
        findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) =>
          where.id === 'god-1'
            ? { role: 'SUPER_ADMIN', authorityTier: 'SYSTEM_GOD', status: 'ACTIVE' }
            : { role: 'SUPER_ADMIN', authorityTier: 'ADMINISTRATIVE', status: 'ACTIVE' },
        ),
      },
    };
    prisma = {
      $transaction: jest.fn(async (callback: (client: any) => Promise<unknown>) => callback(tx)),
      godConfigurationApproval: { findMany: jest.fn().mockResolvedValue([approval]) },
    };
    audit = { createInTransaction: jest.fn().mockResolvedValue({ id: 'audit-1' }) };
    service = new GodConfigurationService(prisma, audit, {} as any);
    jest.spyOn(service as any, 'getMutationPolicy').mockReturnValue({
      stableId: 'runtime.application',
      valueType: 'object',
      riskLevel: 'HIGH',
      editable: true,
      approvalRequired: true,
      snapshotBeforeChange: true,
      allowedKeys: ['enabled'],
      validate: (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value)
        && typeof (value as { enabled?: unknown }).enabled === 'boolean',
    });
  });

  it('creates a reason-required, version-bound approval request and audit atomically', async () => {
    const result = await service.requestApproval(
      'runtime.application', 'UPDATE', 'god-1',
      'Enable after maintenance approval', { enabled: true },
    );
    expect(result).toEqual(approval);
    expect(tx.godConfigurationApproval.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        configurationId: 'config-1', requestedVersion: 4, requestedById: 'god-1',
        action: 'UPDATE', proposedValue: { enabled: true }, reason: 'Enable after maintenance approval', targetSnapshotVersion: null,
      }),
    });
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'GOD_CONFIGURATION_APPROVAL_REQUESTED', actorId: 'god-1',
    }));
  });

  it('does not create an approval when the configuration is not approval-enabled', async () => {
    tx.godConfiguration.findUnique.mockResolvedValueOnce({ ...config, approvalRequired: false });
    await expect(service.requestApproval(
      'runtime.application', 'UPDATE', 'god-1', 'Enable after maintenance approval', { enabled: true },
    )).rejects.toThrow('not enabled for approval-based changes');
    expect(tx.godConfigurationApproval.create).not.toHaveBeenCalled();
  });

  it('rechecks the stable-ID allowlist at approval time before applying a pending change', async () => {
    (service as any).getMutationPolicy = jest.fn(() => {
      throw new BadRequestException('Configuration runtime.application is not on the approved God Configuration mutation allowlist.');
    });
    await expect(service.decideApproval('approval-1', 'superadmin-2', 'APPROVE', 'Independent review completed'))
      .rejects.toThrow('not on the approved God Configuration mutation allowlist');
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
    expect(tx.godConfigurationSnapshot.create).not.toHaveBeenCalled();
  });

  it('rejects self-approval before any configuration mutation', async () => {
    await expect(service.decideApproval('approval-1', 'god-1', 'APPROVE', 'Independent review completed'))
      .rejects.toThrow('requester cannot approve');
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
    expect(tx.godConfigurationSnapshot.create).not.toHaveBeenCalled();
  });

  it('applies an approved change with snapshot, independent approver and audit in one serializable transaction', async () => {
    const result = await service.decideApproval('approval-1', 'superadmin-2', 'APPROVE', 'Independent review completed');
    expect(result.configuration).toMatchObject({ id: 'config-1', version: 5, currentValue: { enabled: true } });
    expect(tx.godConfigurationSnapshot.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        stableId: 'runtime.application', version: 4, actorId: 'superadmin-2',
      }),
    });
    expect(tx.godConfiguration.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'config-1' }, data: expect.objectContaining({ version: { increment: 1 } }),
    }));
    expect(tx.godConfigurationApproval.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'approval-1' },
      data: expect.objectContaining({ status: 'APPROVED', decidedById: 'superadmin-2', resultVersion: 5 }),
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'GOD_CONFIGURATION_APPROVAL_APPLIED', actorId: 'superadmin-2',
    }));
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('rejects approval when the requesting SYSTEM_GOD account has since been deactivated', async () => {
    tx.user.findUnique.mockImplementation(({ where }: { where: { id: string } }) =>
      where.id === 'god-1'
        ? { role: 'SUPER_ADMIN', authorityTier: 'SYSTEM_GOD', status: 'SUSPENDED' }
        : { role: 'SUPER_ADMIN', authorityTier: 'ADMINISTRATIVE', status: 'ACTIVE' },
    );
    await expect(service.decideApproval('approval-1', 'superadmin-2', 'APPROVE', 'Independent review completed'))
      .rejects.toThrow('requesting account no longer holds active SYSTEM_GOD authority');
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
  });

  it('rejects an approver who is not an active administrative Super Admin', async () => {
    tx.user.findUnique.mockImplementation(({ where }: { where: { id: string } }) =>
      where.id === 'god-1'
        ? { role: 'SUPER_ADMIN', authorityTier: 'SYSTEM_GOD', status: 'ACTIVE' }
        : { role: 'ADMIN', authorityTier: 'ADMINISTRATIVE', status: 'ACTIVE' },
    );
    await expect(service.decideApproval('approval-1', 'admin-2', 'APPROVE', 'Independent review completed'))
      .rejects.toThrow('independent active administrative Super Admin');
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
  });

  it('rejects stale approvals if the configuration version has changed', async () => {
    tx.godConfigurationApproval.findUnique.mockResolvedValueOnce({
      ...approval, configuration: { ...config, version: 5 },
    });
    await expect(service.decideApproval('approval-1', 'superadmin-2', 'APPROVE', 'Independent review completed'))
      .rejects.toThrow('Configuration changed after this request');
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
  });

  it('expires a stale approval request without applying the proposed value', async () => {
    tx.godConfigurationApproval.findUnique.mockResolvedValueOnce({
      ...approval, expiresAt: new Date(Date.now() - 1000),
    });
    const result = await service.decideApproval('approval-1', 'superadmin-2', 'APPROVE', 'Reviewed after the approval deadline');
    expect(result).toMatchObject({ status: 'EXPIRED' });
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
    expect(tx.godConfigurationApproval.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'approval-1' }, data: expect.objectContaining({ status: 'EXPIRED' }),
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'GOD_CONFIGURATION_APPROVAL_EXPIRED',
    }));
  });

  it('records independent rejection without applying the proposed value', async () => {
    const result = await service.decideApproval('approval-1', 'superadmin-2', 'REJECT', 'Change conflicts with current policy');
    expect(result).toMatchObject({ status: 'REJECTED', decidedById: 'superadmin-2' });
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'GOD_CONFIGURATION_APPROVAL_REJECTED',
    }));
  });
});
