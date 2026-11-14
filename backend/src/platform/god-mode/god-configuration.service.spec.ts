import { Prisma } from '@prisma/client';
import { GodConfigurationService } from './god-configuration.service';

describe('GodConfigurationService validation policy governance', () => {
  let service: GodConfigurationService;
  let tx: any;
  let prisma: any;
  let audit: any;
  let registry: any;

  beforeEach(() => {
    tx = {
      systemSetting: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'validation-policy' }),
        update: jest.fn().mockResolvedValue({ id: 'validation-policy' }),
      },
    };
    prisma = {
      $transaction: jest.fn(async (callback, options) => callback(tx)),
      systemSetting: { findUnique: jest.fn().mockResolvedValue({ value: { defaults: { emailDuplicate: 'BLOCK' }, modules: {}, resources: {} } }) },
    };
    audit = { createInTransaction: jest.fn().mockResolvedValue({ id: 'audit-1' }) };
    registry = { getField: jest.fn(), get: jest.fn(), refreshValidationPolicy: jest.fn().mockResolvedValue(undefined) };
    service = new GodConfigurationService(prisma, audit, registry);
  });

  const allowRuntimePolicy = (approvalRequired = false) => {
    jest.spyOn(service as any, 'getMutationPolicy').mockReturnValue({
      stableId: 'runtime.application',
      valueType: 'object',
      riskLevel: approvalRequired ? 'HIGH' : 'LOW',
      editable: true,
      approvalRequired,
      snapshotBeforeChange: true,
      allowedKeys: ['enabled'],
      validate: (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value)
        && typeof (value as { enabled?: unknown }).enabled === 'boolean',
    });
  };

  it('requires a meaningful reason before opening a transaction', async () => {
    await expect(service.updateValidationPolicy({ defaults: { emailDuplicate: 'BLOCK' } }, 'god-1', 'short'))
      .rejects.toThrow('meaningful validation-policy change reason');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('commits the policy and its actor/reason audit event atomically', async () => {
    const policy = { defaults: { emailDuplicate: 'BLOCK' }, modules: {}, resources: {} };
    const result = await service.updateValidationPolicy(policy, 'god-1', 'Approved duplicate policy update');
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(tx.systemSetting.create).toHaveBeenCalledWith({ data: expect.objectContaining({ id: 'validation-policy', key: 'validation.policy', updatedById: 'god-1' }) });
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      actorId: 'god-1', action: 'VALIDATION_POLICY_UPDATED', resourceId: 'validation-policy',
      metadata: expect.objectContaining({ reason: 'Approved duplicate policy update' }),
    }));
    expect(registry.refreshValidationPolicy).toHaveBeenCalledTimes(1);
    expect(result).toEqual(policy);
  });

  it('does not refresh the active registry when the audit transaction fails', async () => {
    audit.createInTransaction.mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(service.updateValidationPolicy(
      { defaults: { emailDuplicate: 'BLOCK' }, modules: {}, resources: {} },
      'god-1', 'Approved duplicate policy update',
    )).rejects.toThrow('audit unavailable');
    expect(registry.refreshValidationPolicy).not.toHaveBeenCalled();
  });

  it('requires a meaningful reason before a God configuration update transaction', async () => {
    await expect(service.update('runtime.application', { enabled: true }, 'god-1', 'short'))
      .rejects.toThrow('meaningful God configuration change reason');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('keeps every generic configuration metadata-only until a stable ID is explicitly allowlisted', async () => {
    await expect(service.update('runtime.application', { enabled: true }, 'god-1', 'Enable runtime configuration'))
      .rejects.toThrow('not on the approved God Configuration mutation allowlist');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a stable ID without a typed policy', async () => {
    await expect(service.update('unregistered.setting', {}, 'god-1', 'Enable runtime configuration'))
      .rejects.toThrow('has no typed God Configuration policy');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects fields outside a setting-specific allowlisted schema', async () => {
    allowRuntimePolicy(false);
    await expect(service.update('runtime.application', { enabled: true, adminOverride: true }, 'god-1', 'Enable runtime configuration'))
      .rejects.toThrow('unsupported field(s): adminOverride');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reconciles database editability and risk flags from the typed policy registry', async () => {
    prisma.godConfiguration = { upsert: jest.fn().mockResolvedValue({}) };
    await service.onModuleInit();
    const calls = prisma.godConfiguration.upsert.mock.calls.map(([args]) => args);
    const runtime = calls.find(({ where }) => where.stableId === 'runtime.application');
    const themes = calls.find(({ where }) => where.stableId === 'themes.application-ui');
    expect(runtime.create).toMatchObject({
      editable: false, riskLevel: 'HIGH', approvalRequired: true, snapshotBeforeChange: true,
    });
    expect(runtime.update).toMatchObject({
      editable: false, riskLevel: 'HIGH', approvalRequired: true, snapshotBeforeChange: true,
    });
    expect(themes.create).toMatchObject({
      editable: false, riskLevel: 'LOW', approvalRequired: false, snapshotBeforeChange: true,
    });
    expect(calls).toHaveLength(28);
  });

  it('blocks direct mutation when the registry marks approval as required', async () => {
    allowRuntimePolicy(true);
    tx.godConfiguration = {
      findUnique: jest.fn().mockResolvedValue({
        id: 'config-1', stableId: 'runtime.application', editable: true, godOnly: true,
        approvalRequired: true, snapshotBeforeChange: true, version: 4, currentValue: { enabled: false },
      }),
      update: jest.fn(),
    };
    tx.godConfigurationSnapshot = { create: jest.fn() };

    await expect(service.update('runtime.application', { enabled: true }, 'god-1', 'Enable approved runtime setting'))
      .rejects.toThrow('requires independent approval');
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
    expect(tx.godConfigurationSnapshot.create).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('blocks direct rollback when the registry marks approval as required', async () => {
    allowRuntimePolicy(true);
    tx.godConfiguration = {
      findUnique: jest.fn().mockResolvedValue({
        id: 'config-1', stableId: 'runtime.application', editable: true, approvalRequired: true,
        version: 5, currentValue: { enabled: true },
      }),
      update: jest.fn(),
    };
    tx.godConfigurationSnapshot = {
      findFirst: jest.fn(),
      create: jest.fn(),
    };

    await expect(service.rollback('runtime.application', 2, 'god-1', 'Restore known-good runtime policy'))
      .rejects.toThrow('requires independent approval');
    expect(tx.godConfigurationSnapshot.findFirst).not.toHaveBeenCalled();
    expect(tx.godConfiguration.update).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('updates God configuration, snapshot and audit atomically', async () => {
    allowRuntimePolicy(false);
    const item = {
      id: 'config-1', stableId: 'runtime.application', editable: true, godOnly: true,
      snapshotBeforeChange: true, version: 4, currentValue: { enabled: false },
    };
    const updated = { ...item, version: 5, currentValue: { enabled: true } };
    tx.godConfiguration = {
      findUnique: jest.fn().mockResolvedValue(item),
      update: jest.fn().mockResolvedValue(updated),
    };
    tx.godConfigurationSnapshot = { create: jest.fn().mockResolvedValue({ id: 'snapshot-1' }) };

    const result = await service.update('runtime.application', { enabled: true }, 'god-1', 'Enable approved runtime setting');

    expect(result).toEqual(updated);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(tx.godConfigurationSnapshot.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ stableId: 'runtime.application', version: 4, actorId: 'god-1', reason: 'Enable approved runtime setting' }),
    });
    expect(tx.godConfiguration.update).toHaveBeenCalled();
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'GOD_CONFIGURATION_UPDATED',
      metadata: expect.objectContaining({ reason: 'Enable approved runtime setting', version: 5 }),
    }));
  });

  it('requires a meaningful reason before a God configuration rollback transaction', async () => {
    await expect(service.rollback('runtime.application', 2, 'god-1', ''))
      .rejects.toThrow('meaningful God configuration rollback reason');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rolls back configuration, preserves the prior value and audits atomically', async () => {
    allowRuntimePolicy(false);
    const item = {
      id: 'config-1', stableId: 'runtime.application', editable: true, snapshotBeforeChange: true, version: 5,
      currentValue: { enabled: true },
    };
    const snapshot = { value: { enabled: false } };
    const updated = { ...item, version: 6, currentValue: { enabled: false } };
    tx.godConfiguration = {
      findUnique: jest.fn().mockResolvedValue(item),
      update: jest.fn().mockResolvedValue(updated),
    };
    tx.godConfigurationSnapshot = {
      findFirst: jest.fn().mockResolvedValue(snapshot),
      create: jest.fn().mockResolvedValue({ id: 'snapshot-2' }),
    };

    const result = await service.rollback('runtime.application', 2, 'god-1', 'Restore known-good runtime policy');

    expect(result).toEqual(updated);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(tx.godConfigurationSnapshot.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version: 5, actorId: 'god-1', reason: 'PRE_ROLLBACK_FROM_5: Restore known-good runtime policy' }),
    });
    expect(tx.godConfiguration.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ currentValue: { enabled: false }, version: { increment: 1 } }),
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'GOD_CONFIGURATION_ROLLBACK',
      metadata: expect.objectContaining({ reason: 'Restore known-good runtime policy', targetVersion: 2, newVersion: 6 }),
    }));
  });
});
