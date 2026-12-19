import { ModuleLifecycleService } from './module-lifecycle.service';
import { RegistryService } from './registry.service';

describe('ModuleLifecycleService', () => {
  let registry: RegistryService;
  let lifecycle: ModuleLifecycleService;
  let prisma: any;

  beforeEach(() => {
    registry = new RegistryService({
      validate: jest.fn(),
    } as any);

    prisma = {
      systemSetting: { findUnique: jest.fn().mockResolvedValue(null), upsert: jest.fn().mockResolvedValue({}) },
      auditEvent: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    prisma['$transaction'] = jest.fn((callback: (tx: any) => unknown) => callback(prisma));
    lifecycle = new ModuleLifecycleService(registry, prisma);
  });


  describe('governed lifecycle changes', () => {
    it('persists a lifecycle transition and its audit event atomically', async () => {
      registry.registerModule({ id: 'platform', name: 'Platform', lifecycle: 'ACTIVE' });

      await expect(lifecycle.updateLifecycle('platform', 'DISABLED', 'god-1', 'Approved controlled platform shutdown')).resolves.toMatchObject({
        moduleId: 'platform', lifecycle: 'DISABLED', previousLifecycle: 'ACTIVE', version: 1, action: 'UPDATE',
      });
      expect(prisma.systemSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({
        where: { key: 'platform.module-lifecycle' },
        create: expect.objectContaining({ updatedById: 'god-1', editable: false }),
      }));
      expect(prisma.auditEvent.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ actorId: 'god-1', action: 'GOD_MODULE_LIFECYCLE_UPDATED', resourceId: 'platform' }),
      }));
      expect(lifecycle.getState('platform')).toBe('DISABLED');
    });

    it('rolls back to the state before a selected history version and records the rollback', async () => {
      registry.registerModule({ id: 'platform', name: 'Platform', lifecycle: 'DISABLED' });
      prisma.systemSetting.findUnique.mockResolvedValue({ value: {
        modules: { platform: 'DISABLED' },
        history: [{ moduleId: 'platform', version: 1, from: 'ACTIVE', to: 'DISABLED', action: 'UPDATE', reason: 'Approved shutdown', actorId: 'god-1', createdAt: new Date().toISOString(), ipAddress: null, userAgent: null }],
      } });

      await expect(lifecycle.rollbackLifecycle('platform', 1, 'god-2', 'Approved rollback after review')).resolves.toMatchObject({
        moduleId: 'platform', lifecycle: 'ACTIVE', previousLifecycle: 'DISABLED', action: 'ROLLBACK', version: 2,
      });
      expect(lifecycle.getState('platform')).toBe('ACTIVE');
      expect(prisma.auditEvent.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ action: 'GOD_MODULE_LIFECYCLE_ROLLED_BACK' }),
      }));
    });

    it('rejects a lifecycle change without a meaningful reason', async () => {
      registry.registerModule({ id: 'platform', name: 'Platform', lifecycle: 'ACTIVE' });
      await expect(lifecycle.updateLifecycle('platform', 'DISABLED', 'god-1', 'no'))
        .rejects.toThrow('A meaningful reason of at least 10 characters is required.');
      expect(prisma.systemSetting.upsert).not.toHaveBeenCalled();
    });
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
});
