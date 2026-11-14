import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ModuleDefinition,
  ModuleLifecycleState,
} from './module-definition.interface';
import { RegistryService } from './registry.service';

export interface ModuleLifecycleStatus {
  moduleId: string;
  lifecycle: ModuleLifecycleState;
  operational: boolean;
  unavailableDependencies: string[];
}

type PersistedModuleLifecycle = {
  version?: number;
  modules?: Record<string, ModuleLifecycleState>;
  lastChange?: {
    moduleId: string;
    from: ModuleLifecycleState;
    to: ModuleLifecycleState;
    reason: string;
    actorId: string;
    changedAt: string;
  };
};

const LIFECYCLE_SETTING_KEY = 'registry.modules.lifecycle';
const LIFECYCLE_SETTING_ID = 'registry-modules-lifecycle';
const VALID_STATES = new Set<ModuleLifecycleState>([
  'ACTIVE',
  'DISABLED',
  'DEPRECATED',
]);

@Injectable()
export class ModuleLifecycleService implements OnModuleInit {
  constructor(
    private readonly registry: RegistryService,
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly audit?: AuditService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.prisma) return;
    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: LIFECYCLE_SETTING_KEY },
      select: { value: true },
    });
    const value = setting?.value as PersistedModuleLifecycle | undefined;
    for (const [moduleId, lifecycle] of Object.entries(value?.modules ?? {})) {
      if (this.registry.hasModule(moduleId) && VALID_STATES.has(lifecycle)) {
        this.registry.setModuleLifecycle(moduleId, lifecycle);
      }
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
      throw new BadRequestException(`Invalid module lifecycle transition: ${from} -> ${to}.`);
    }
  }

  async updateLifecycle(
    moduleId: string,
    lifecycle: ModuleLifecycleState,
    actorId: string,
    reason: string,
    requestContext?: { ipAddress?: string | null; userAgent?: string | null },
  ) {
    if (!this.prisma || !this.audit) {
      throw new ConflictException('Persistent module lifecycle governance is unavailable.');
    }
    if (!actorId) throw new ForbiddenException('An authenticated actor is required.');
    if (!VALID_STATES.has(lifecycle)) throw new BadRequestException('Unsupported module lifecycle state.');
    const normalizedReason = reason?.trim();
    if (!normalizedReason || normalizedReason.length < 8 || normalizedReason.length > 500) {
      throw new BadRequestException('A meaningful change reason (8-500 characters) is required.');
    }

    const current = this.registry.getModule(moduleId);
    if (!current) throw new NotFoundException(`Module '${moduleId}' is not registered.`);
    if (moduleId === 'platform' && lifecycle !== 'ACTIVE') {
      throw new ForbiddenException('The platform root module cannot be disabled or deprecated.');
    }
    this.assertTransitionAllowed(current.lifecycle, lifecycle);

    if (lifecycle === 'DISABLED') {
      const blockingDependents = this.registry.getAllModules()
        .filter((module) =>
          module.lifecycle !== 'DISABLED' &&
          (module.dependencies ?? []).includes(moduleId),
        )
        .map((module) => module.id);
      if (blockingDependents.length) {
        throw new ConflictException(
          `Disable dependent modules first: ${blockingDependents.join(', ')}.`,
        );
      }
    } else {
      const unavailable = this.getUnavailableDependencies(moduleId);
      if (unavailable.length) {
        throw new ConflictException(
          `Module dependencies are not operational: ${unavailable.join(', ')}.`,
        );
      }
    }

    const changedAt = new Date();
    let version = 1;
    await this.prisma.$transaction(async (tx) => {
      const persisted = await tx.systemSetting.findUnique({
        where: { key: LIFECYCLE_SETTING_KEY },
        select: { id: true, value: true },
      });
      const previousValue = (persisted?.value ?? {}) as PersistedModuleLifecycle;
      const previousState = previousValue.modules?.[moduleId] ?? current.lifecycle;
      if (previousState !== current.lifecycle) {
        throw new ConflictException('Module lifecycle changed elsewhere. Refresh the Registry before retrying.');
      }
      version = (Number(previousValue.version) || 0) + 1;
      const nextValue: Prisma.InputJsonValue = {
        version,
        modules: {
          ...(previousValue.modules ?? {}),
          [moduleId]: lifecycle,
        },
        lastChange: {
          moduleId,
          from: current.lifecycle,
          to: lifecycle,
          reason: normalizedReason,
          actorId,
          changedAt: changedAt.toISOString(),
        },
      };

      await tx.systemSetting.upsert({
        where: { key: LIFECYCLE_SETTING_KEY },
        create: {
          id: LIFECYCLE_SETTING_ID,
          key: LIFECYCLE_SETTING_KEY,
          value: nextValue,
          category: 'registry',
          label: 'Versioned canonical module lifecycle state',
          editable: true,
          updatedById: actorId,
          updatedAt: changedAt,
        },
        update: {
          value: nextValue,
          category: 'registry',
          label: 'Versioned canonical module lifecycle state',
          editable: true,
          updatedById: actorId,
          updatedAt: changedAt,
        },
      });

      await this.audit!.createInTransaction(tx, {
        actorId,
        action: 'PLATFORM_MODULE_LIFECYCLE_UPDATED',
        resourceType: 'MODULE',
        resourceId: moduleId,
        description: `Module '${moduleId}' changed from ${current.lifecycle} to ${lifecycle}.`,
        metadata: {
          version,
          from: current.lifecycle,
          to: lifecycle,
          reason: normalizedReason,
          previousSnapshot: previousValue as Prisma.InputJsonValue,
          changedAt: changedAt.toISOString(),
        },
        ipAddress: requestContext?.ipAddress ?? null,
        userAgent: requestContext?.userAgent ?? null,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const updated = this.registry.setModuleLifecycle(moduleId, lifecycle);
    return {
      ...updated,
      status: this.getStatus(moduleId),
      version,
      changedAt: changedAt.toISOString(),
      reason: normalizedReason,
    };
  }

  async rollbackLifecycle(
    moduleId: string,
    targetVersion: number,
    actorId: string,
    reason: string,
    requestContext?: { ipAddress?: string | null; userAgent?: string | null },
  ) {
    if (!Number.isInteger(targetVersion) || targetVersion < 1) {
      throw new BadRequestException('A valid lifecycle history version is required.');
    }
    const history = await this.getHistory(moduleId, 100);
    const event = history.find((entry) => {
      const metadata = entry.metadata as Record<string, unknown> | null;
      return Number(metadata?.version) === targetVersion;
    });
    if (!event) {
      throw new NotFoundException(`Lifecycle history version ${targetVersion} was not found for module '${moduleId}'.`);
    }
    const metadata = event.metadata as Record<string, unknown>;
    const previousState = metadata.from;
    if (typeof previousState !== 'string' || !VALID_STATES.has(previousState as ModuleLifecycleState)) {
      throw new ConflictException('The selected lifecycle history entry has no valid previous state.');
    }
    return this.updateLifecycle(
      moduleId,
      previousState as ModuleLifecycleState,
      actorId,
      reason,
      requestContext,
    );
  }

  async getHistory(moduleId: string, limit = 50) {
    if (!this.registry.hasModule(moduleId)) throw new NotFoundException(`Module '${moduleId}' is not registered.`);
    if (!this.prisma) return [];
    return this.prisma.auditEvent.findMany({
      where: {
        action: 'PLATFORM_MODULE_LIFECYCLE_UPDATED',
        resourceType: 'MODULE',
        resourceId: moduleId,
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
      select: {
        id: true,
        actorId: true,
        action: true,
        description: true,
        metadata: true,
        createdAt: true,
      },
    });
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
      if (!dependency || dependency.lifecycle === 'DISABLED' || !this.isDependencyOperational(dependency)) {
        unavailable.push(dependencyId);
      }
    }
    return unavailable;
  }

  private isDependencyOperational(module: ModuleDefinition): boolean {
    for (const dependencyId of module.dependencies ?? []) {
      const dependency = this.registry.getModule(dependencyId);
      if (!dependency || dependency.lifecycle === 'DISABLED' || !this.isDependencyOperational(dependency)) {
        return false;
      }
    }
    return true;
  }
}
