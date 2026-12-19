import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ModuleDefinition, ModuleLifecycleState } from './module-definition.interface';
import { RegistryService } from './registry.service';

const SETTING_KEY = 'platform.module-lifecycle';

type LifecycleHistoryEntry = {
  moduleId: string;
  version: number;
  from: ModuleLifecycleState;
  to: ModuleLifecycleState;
  action: 'UPDATE' | 'ROLLBACK';
  reason: string;
  actorId: string;
  createdAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  rolledBackFromVersion?: number;
};

type LifecycleStore = {
  modules: Record<string, ModuleLifecycleState>;
  history: LifecycleHistoryEntry[];
};

export interface ModuleLifecycleStatus {
  moduleId: string;
  lifecycle: ModuleLifecycleState;
  operational: boolean;
  unavailableDependencies: string[];
}

@Injectable()
export class ModuleLifecycleService implements OnModuleInit {
  constructor(
    private readonly registry: RegistryService,
    private readonly prisma: PrismaService,
  ) {}

  async onModuleInit(): Promise<void> {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: SETTING_KEY } });
    const store = this.parseStore(setting?.value);
    for (const [moduleId, lifecycle] of Object.entries(store.modules)) {
      if (this.registry.hasModule(moduleId)) this.registry.setModuleLifecycle(moduleId, lifecycle);
    }
  }

  getState(moduleId: string): ModuleLifecycleState | undefined {
    return this.registry.getModule(moduleId)?.lifecycle;
  }

  canTransition(from: ModuleLifecycleState, to: ModuleLifecycleState): boolean {
    if (from === to) return false;
    if (from === 'ACTIVE') return to === 'DISABLED' || to === 'DEPRECATED';
    if (from === 'DISABLED') return to === 'ACTIVE';
    if (from === 'DEPRECATED') return to === 'ACTIVE' || to === 'DISABLED';
    return false;
  }

  assertTransitionAllowed(from: ModuleLifecycleState, to: ModuleLifecycleState): void {
    if (!this.canTransition(from, to)) {
      throw new BadRequestException('Invalid module lifecycle transition: ' + from + ' -> ' + to + '.');
    }
  }

  async updateLifecycle(
    moduleId: string,
    lifecycle: ModuleLifecycleState,
    actorId: string,
    reason: string,
    context: { ipAddress?: string; userAgent?: string | null } = {},
  ) {
    return this.transition(moduleId, lifecycle, actorId, reason, 'UPDATE', context);
  }

  async rollbackLifecycle(
    moduleId: string,
    version: number,
    actorId: string,
    reason: string,
    context: { ipAddress?: string; userAgent?: string | null } = {},
  ) {
    if (!Number.isInteger(version) || version < 1) throw new BadRequestException('A valid lifecycle history version is required.');
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: SETTING_KEY } });
    const store = this.parseStore(setting?.value);
    const target = store.history.find((entry) => entry.moduleId === moduleId && entry.version === version);
    if (!target) throw new NotFoundException('The requested module lifecycle history version was not found.');
    return this.transition(moduleId, target.from, actorId, reason, 'ROLLBACK', context, version);
  }

  async getHistory(moduleId: string): Promise<LifecycleHistoryEntry[]> {
    if (!this.registry.hasModule(moduleId)) throw new NotFoundException('Module is not registered.');
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: SETTING_KEY } });
    return this.parseStore(setting?.value).history
      .filter((entry) => entry.moduleId === moduleId)
      .sort((left, right) => right.version - left.version);
  }

  private async transition(
    moduleId: string,
    next: ModuleLifecycleState,
    actorId: string,
    reason: string,
    action: 'UPDATE' | 'ROLLBACK',
    context: { ipAddress?: string; userAgent?: string | null },
    rolledBackFromVersion?: number,
  ) {
    if (!this.registry.hasModule(moduleId)) throw new NotFoundException('Module is not registered.');
    if (!actorId || !actorId.trim()) throw new BadRequestException('An authenticated actor is required.');
    if (!reason || reason.trim().length < 10) throw new BadRequestException('A meaningful reason of at least 10 characters is required.');

    const result = await this.prisma['$transaction'](async (tx) => {
      const setting = await tx.systemSetting.findUnique({ where: { key: SETTING_KEY } });
      const store = this.parseStore(setting?.value);
      const current = store.modules[moduleId] ?? this.registry.getModule(moduleId)?.lifecycle;
      if (!current) throw new NotFoundException('Module is not registered.');
      this.assertTransitionAllowed(current, next);
      const previousEntries = store.history.filter((entry) => entry.moduleId === moduleId);
      const version = previousEntries.reduce((highest, entry) => Math.max(highest, entry.version), 0) + 1;
      const entry: LifecycleHistoryEntry = {
        moduleId,
        version,
        from: current,
        to: next,
        action,
        reason: reason.trim(),
        actorId,
        createdAt: new Date().toISOString(),
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        ...(rolledBackFromVersion ? { rolledBackFromVersion } : {}),
      };
      const updated: LifecycleStore = {
        modules: { ...store.modules, [moduleId]: next },
        history: [...store.history, entry],
      };
      await tx.systemSetting.upsert({
        where: { key: SETTING_KEY },
        create: {
          id: 'platform-module-lifecycle',
          key: SETTING_KEY,
          value: updated as unknown as Prisma.InputJsonValue,
          category: 'platform',
          label: 'Platform module lifecycle state and history',
          editable: false,
          updatedById: actorId,
        },
        update: {
          value: updated as unknown as Prisma.InputJsonValue,
          category: 'platform',
          label: 'Platform module lifecycle state and history',
          editable: false,
          updatedById: actorId,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorId,
          action: action === 'ROLLBACK' ? 'GOD_MODULE_LIFECYCLE_ROLLED_BACK' : 'GOD_MODULE_LIFECYCLE_UPDATED',
          resourceType: 'PLATFORM_MODULE',
          resourceId: moduleId,
          description: 'Module lifecycle changed from ' + current + ' to ' + next + '.',
          metadata: {
            moduleId,
            from: current,
            to: next,
            version,
            action,
            reason: reason.trim(),
            rolledBackFromVersion: rolledBackFromVersion ?? null,
          },
          ipAddress: context.ipAddress ?? null,
          userAgent: context.userAgent ?? null,
        },
      });
      return { moduleId, lifecycle: next, previousLifecycle: current, version, action, reason: reason.trim() };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    this.registry.setModuleLifecycle(moduleId, next);
    return result;
  }

  private parseStore(value: unknown): LifecycleStore {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { modules: {}, history: [] };
    const source = value as Record<string, unknown>;
    const modules: Record<string, ModuleLifecycleState> = {};
    if (source.modules && typeof source.modules === 'object' && !Array.isArray(source.modules)) {
      for (const [moduleId, lifecycle] of Object.entries(source.modules as Record<string, unknown>)) {
        if (lifecycle === 'ACTIVE' || lifecycle === 'DISABLED' || lifecycle === 'DEPRECATED') modules[moduleId] = lifecycle;
      }
    }
    const history = Array.isArray(source.history) ? source.history.filter((entry): entry is LifecycleHistoryEntry => {
      if (!entry || typeof entry !== 'object') return false;
      const item = entry as Record<string, unknown>;
      return typeof item.moduleId === 'string' && Number.isInteger(item.version)
        && (item.from === 'ACTIVE' || item.from === 'DISABLED' || item.from === 'DEPRECATED')
        && (item.to === 'ACTIVE' || item.to === 'DISABLED' || item.to === 'DEPRECATED')
        && (item.action === 'UPDATE' || item.action === 'ROLLBACK')
        && typeof item.reason === 'string' && typeof item.actorId === 'string'
        && typeof item.createdAt === 'string';
    }) : [];
    return { modules, history };
  }

  isActive(moduleId: string): boolean {
    return this.getState(moduleId) === 'ACTIVE';
  }

  isOperational(moduleId: string): boolean {
    return this.getStatus(moduleId)?.operational ?? false;
  }

  getUnavailableDependencies(moduleId: string): string[] {
    return this.getStatus(moduleId)?.unavailableDependencies ?? [];
  }

  getStatus(moduleId: string): ModuleLifecycleStatus | undefined {
    const module = this.registry.getModule(moduleId);
    if (!module) return undefined;
    const unavailableDependencies = this.findUnavailableDependencies(module);
    return {
      moduleId: module.id,
      lifecycle: module.lifecycle,
      operational: module.lifecycle !== 'DISABLED' && unavailableDependencies.length === 0,
      unavailableDependencies,
    };
  }

  private findUnavailableDependencies(module: ModuleDefinition): string[] {
    const unavailable: string[] = [];
    for (const dependencyId of module.dependencies ?? []) {
      const dependency = this.registry.getModule(dependencyId);
      if (!dependency || dependency.lifecycle === 'DISABLED' || !this.isDependencyOperational(dependency)) unavailable.push(dependencyId);
    }
    return unavailable;
  }

  private isDependencyOperational(module: ModuleDefinition): boolean {
    for (const dependencyId of module.dependencies ?? []) {
      const dependency = this.registry.getModule(dependencyId);
      if (!dependency || dependency.lifecycle === 'DISABLED' || !this.isDependencyOperational(dependency)) return false;
    }
    return true;
  }
}
