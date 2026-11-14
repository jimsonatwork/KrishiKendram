import { ModuleLifecycleService } from './module-lifecycle.service';
import { RegistryService } from './registry.service';

describe('ModuleLifecycleService', () => {
  let registry: RegistryService;
  let lifecycle: ModuleLifecycleService;

  beforeEach(() => {
    registry = new RegistryService({
      validate: jest.fn(),
    } as any);

    lifecycle = new ModuleLifecycleService(registry);
  });

  describe('state', () => {
    it('returns the lifecycle state of a registered module', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'ACTIVE',
      });

      expect(lifecycle.getState('platform')).toBe('ACTIVE');
    });

    it('returns undefined for an unknown module', () => {
      expect(lifecycle.getState('missing')).toBeUndefined();
      expect(lifecycle.getStatus('missing')).toBeUndefined();
    });
  });

  describe('operational state', () => {
    it('considers an ACTIVE module operational', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'ACTIVE',
      });

      expect(lifecycle.isActive('platform')).toBe(true);
      expect(lifecycle.isOperational('platform')).toBe(true);
    });

    it('considers a DISABLED module non-operational', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'DISABLED',
      });

      expect(lifecycle.isActive('platform')).toBe(false);
      expect(lifecycle.isOperational('platform')).toBe(false);
    });

    it('considers a DEPRECATED module operational', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'DEPRECATED',
      });

      expect(lifecycle.isActive('platform')).toBe(false);
      expect(lifecycle.isOperational('platform')).toBe(true);
    });
  });

  describe('dependencies', () => {
    it('considers an active dependency operational', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'ACTIVE',
      });

      registry.registerModule({
        id: 'farms',
        name: 'Farms',
        lifecycle: 'ACTIVE',
        dependencies: ['platform'],
      });

      expect(lifecycle.isOperational('farms')).toBe(true);
      expect(lifecycle.getUnavailableDependencies('farms')).toEqual([]);
    });

    it('considers a disabled dependency unavailable', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'DISABLED',
      });

      registry.registerModule({
        id: 'farms',
        name: 'Farms',
        lifecycle: 'ACTIVE',
        dependencies: ['platform'],
      });

      expect(lifecycle.isOperational('farms')).toBe(false);
      expect(
        lifecycle.getUnavailableDependencies('farms'),
      ).toEqual(['platform']);
    });

    it('keeps a deprecated dependency operational', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'DEPRECATED',
      });

      registry.registerModule({
        id: 'farms',
        name: 'Farms',
        lifecycle: 'ACTIVE',
        dependencies: ['platform'],
      });

      expect(lifecycle.isOperational('farms')).toBe(true);
      expect(
        lifecycle.getUnavailableDependencies('farms'),
      ).toEqual([]);
    });

    it('propagates dependency unavailability through a chain', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'DISABLED',
      });

      registry.registerModule({
        id: 'farms',
        name: 'Farms',
        lifecycle: 'ACTIVE',
        dependencies: ['platform'],
      });

      registry.registerModule({
        id: 'assets',
        name: 'Assets',
        lifecycle: 'ACTIVE',
        dependencies: ['farms'],
      });

      expect(lifecycle.isOperational('assets')).toBe(false);
      expect(
        lifecycle.getUnavailableDependencies('assets'),
      ).toEqual(['farms']);
    });
  });

  describe('status', () => {
    it('returns a complete lifecycle status without exposing mutable registry state', () => {
      registry.registerModule({
        id: 'platform',
        name: 'Platform',
        lifecycle: 'ACTIVE',
      });

      registry.registerModule({
        id: 'farms',
        name: 'Farms',
        lifecycle: 'ACTIVE',
        dependencies: ['platform'],
      });

      const status = lifecycle.getStatus('farms');

      expect(status).toEqual({
        moduleId: 'farms',
        lifecycle: 'ACTIVE',
        operational: true,
        unavailableDependencies: [],
      });

      status!.unavailableDependencies.push('unexpected');

      expect(
        lifecycle.getUnavailableDependencies('farms'),
      ).toEqual([]);
    });
  });


describe('ModuleLifecycleService persistence and governance', () => {
  const makeRegistry = () => {
    const registry = new RegistryService({ validate: jest.fn() } as any, {} as any);
    registry.registerModule({ id: 'platform', name: 'Platform', lifecycle: 'ACTIVE' });
    registry.registerModule({ id: 'farms', name: 'Farms', lifecycle: 'ACTIVE' });
    registry.registerModule({ id: 'reports', name: 'Reports', lifecycle: 'ACTIVE', dependencies: ['farms'] });
    return registry;
  };

  it('restores persisted module lifecycle state at startup', async () => {
    const registry = makeRegistry();
    const prisma = {
      systemSetting: {
        findUnique: jest.fn().mockResolvedValue({
          value: { version: 3, modules: { farms: 'DISABLED' } },
        }),
      },
    };
    const service = new ModuleLifecycleService(registry, prisma as any, {} as any);
    await service.onModuleInit();
    expect(service.getState('farms')).toBe('DISABLED');
    expect(service.getState('platform')).toBe('ACTIVE');
  });

  it('persists lifecycle changes with versioned audit history in one transaction', async () => {
    const registry = makeRegistry();
    const tx = {
      systemSetting: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      systemSetting: { findUnique: jest.fn() },
      $transaction: jest.fn(async (callback: (client: unknown) => unknown) => callback(tx)),
      auditEvent: { findMany: jest.fn() },
    };
    const audit = { createInTransaction: jest.fn().mockResolvedValue({ id: 'audit-1' }) };
    const service = new ModuleLifecycleService(registry, prisma as any, audit as any);

    const result = await service.updateLifecycle(
      'reports',
      'DISABLED',
      'admin-1',
      'Temporarily pause the reports workspace',
    );

    expect(result).toMatchObject({ id: 'reports', lifecycle: 'DISABLED', version: 1 });
    expect(tx.systemSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { key: 'registry.modules.lifecycle' },
      create: expect.objectContaining({
        id: 'registry-modules-lifecycle',
        value: expect.objectContaining({ version: 1, modules: { reports: 'DISABLED' } }),
      }),
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        actorId: 'admin-1',
        action: 'PLATFORM_MODULE_LIFECYCLE_UPDATED',
        metadata: expect.objectContaining({ version: 1, from: 'ACTIVE', to: 'DISABLED' }),
      }),
    );
    expect(service.getState('reports')).toBe('DISABLED');
  });

  it('rolls back to a recorded prior state as a new audited version', async () => {
    const registry = makeRegistry();
    registry.setModuleLifecycle('reports', 'DISABLED');
    const tx = {
      systemSetting: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'registry-modules-lifecycle',
          value: { version: 4, modules: { reports: 'DISABLED' } },
        }),
        upsert: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      systemSetting: { findUnique: jest.fn() },
      $transaction: jest.fn(async (callback: (client: unknown) => unknown) => callback(tx)),
      auditEvent: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'audit-v4',
          metadata: { version: 4, from: 'ACTIVE', to: 'DISABLED' },
        }]),
      },
    };
    const audit = { createInTransaction: jest.fn().mockResolvedValue({ id: 'audit-v5' }) };
    const service = new ModuleLifecycleService(registry, prisma as any, audit as any);

    const result = await service.rollbackLifecycle(
      'reports',
      4,
      'admin-1',
      'Restore reports after the maintenance window',
    );

    expect(result).toMatchObject({ id: 'reports', lifecycle: 'ACTIVE', version: 5 });
    expect(audit.createInTransaction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'PLATFORM_MODULE_LIFECYCLE_UPDATED',
        metadata: expect.objectContaining({ version: 5, from: 'DISABLED', to: 'ACTIVE' }),
      }),
    );
  });

  it('prevents disabling a module while an active dependent still relies on it', async () => {
    const registry = makeRegistry();
    const service = new ModuleLifecycleService(registry, {} as any, {} as any);
    await expect(
      service.updateLifecycle('farms', 'DISABLED', 'admin-1', 'Pause the farms workspace safely'),
    ).rejects.toThrow('Disable dependent modules first: reports.');
  });

  it('protects the platform root from disable or deprecation', async () => {
    const registry = makeRegistry();
    const service = new ModuleLifecycleService(registry, {} as any, {} as any);
    await expect(
      service.updateLifecycle('platform', 'DISABLED', 'god-1', 'Attempt to disable platform'),
    ).rejects.toThrow('The platform root module cannot be disabled or deprecated.');
  });
});

});
