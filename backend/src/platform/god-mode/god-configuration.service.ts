import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RegistryService } from '../registry/registry.service';

const DEFINITIONS = [
  ['system.truth', 'System Truth & Configuration', 'System Truth', 'Canonical platform root and configuration ownership.', 'object', 'LOW'],
  ['runtime.application', 'Runtime & Application', 'Runtime', 'Application runtime controls and restart requirements.', 'object', 'HIGH'],
  ['database.connections', 'Database & Connections', 'Database Connections', 'Database connection metadata and operational policy.', 'object', 'CRITICAL'],
  ['docker.infrastructure', 'Docker / Infrastructure', 'Infrastructure', 'Docker and infrastructure control metadata.', 'object', 'CRITICAL'],
  ['registry.modules', 'Modules & Registry', 'Modules', 'Canonical module registry and lifecycle metadata.', 'object', 'HIGH'],
  ['registry.resources', 'Resources & Capabilities', 'Resources', 'Resource definitions and capability ownership.', 'object', 'HIGH'],
  ['registry.validation', 'Fields & Validation', 'Validation', 'Field policy and validation ownership.', 'object', 'HIGH'],
  ['authorization.roles', 'Roles & Authorization', 'Authorization', 'Role, permission and delegation policy.', 'object', 'CRITICAL'],
  ['users.lifecycle', 'Users & Lifecycle', 'Users', 'User lifecycle and approval controls.', 'object', 'HIGH'],
  ['navigation.ui', 'Navigation Administration', 'Navigation', 'Navigation ownership and visibility policy.', 'object', 'MEDIUM'],
  ['themes.application-ui', 'Themes & Application UI', 'Themes', 'Theme and application UI policy.', 'object', 'LOW'],
  ['features.flags', 'Feature Flags', 'Feature Flags', 'Controlled feature rollout metadata.', 'object', 'HIGH'],
  ['security.policies', 'Security Policies', 'Security', 'Security policy ownership and enforcement metadata.', 'object', 'CRITICAL'],
  ['workflows.approvals', 'Approval Workflows', 'Workflows', 'Approval and change-governance policy.', 'object', 'HIGH'],
  ['credentials.secrets', 'Credentials & Secrets', 'Credentials', 'Credential artifact policy without exposing secret values.', 'object', 'CRITICAL'],
  ['audit.history', 'Audit & History', 'Audit', 'Audit and history retention/visibility policy.', 'object', 'HIGH'],
  ['recovery.snapshots', 'Snapshots & Recovery', 'Recovery', 'Snapshot, restore and rollback policy.', 'object', 'CRITICAL'],
  ['diagnostics.routes', 'Routes & API Diagnostics', 'Routes', 'Route health and API diagnostics policy.', 'object', 'HIGH'],
  ['diagnostics.system', 'System Diagnostics', 'Diagnostics', 'System health and diagnostic controls.', 'object', 'HIGH'],
  ['dependencies.graph', 'Dependency Graph', 'Dependencies', 'Dependency impact analysis policy.', 'object', 'HIGH'],
  ['ai.control-plane', 'AI Platform Control Plane', 'AI Control Plane', 'Canonical AI registry entrypoint and shared policy inventory.', 'object', 'CRITICAL'],
  ['ai.module-contracts', 'AI Module Contracts', 'AI Module Contracts', 'Centrally stored module contracts linked from KK-AI-REGISTRY-001.', 'object', 'HIGH'],
  ['ai.providers', 'AI Providers & Model Sources', 'AI Providers', 'Provider identity, source, capability, execution mode and readiness policy.', 'object', 'HIGH'],
  ['ai.runtimes', 'AI Runtime & Install Paths', 'AI Runtimes', 'Runtime, installation path, dependency and health-probe policy.', 'object', 'HIGH'],
  ['ai.policies', 'AI Data & Action Policies', 'AI Policies', 'Consent, data classification, action authorization, validation and approval policy.', 'object', 'CRITICAL'],
  ['ai.evaluations', 'AI Evaluation & Quality', 'AI Evaluations', 'Versioned language, accuracy, safety and regression evaluation policy.', 'object', 'HIGH'],
  ['ai.cost-and-scale', 'AI Cost & Scale', 'AI Cost and Scale', 'Budget, quota, concurrency, deployment scale and fallback policy.', 'object', 'HIGH'],
  ['ai.voice-and-conversation', 'AI Voice & Conversation', 'AI Voice and Conversation', 'Conversation, transcript retention, accessibility and cross-device session policy.', 'object', 'HIGH'],
] as const;

type GodConfigurationRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

type GodConfigurationPolicy = {
  stableId: string;
  valueType: 'object';
  riskLevel: GodConfigurationRiskLevel;
  editable: boolean;
  approvalRequired: boolean;
  snapshotBeforeChange: boolean;
  allowedKeys: readonly string[];
  validate: (value: unknown) => boolean;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

// Fail closed: no generic God Configuration entry is mutable until its stable ID,
// field schema, validator and approval policy are explicitly reviewed and allowlisted.
const GOD_CONFIGURATION_MUTATION_ALLOWLIST = new Set<string>([]);

const GOD_CONFIGURATION_POLICIES: Readonly<Record<string, GodConfigurationPolicy>> = Object.freeze(
  Object.fromEntries(
    DEFINITIONS.map(([stableId, , , , valueType, riskLevel]) => [
      stableId,
      {
        stableId,
        valueType,
        riskLevel,
        editable: false,
        approvalRequired: riskLevel === 'HIGH' || riskLevel === 'CRITICAL',
        snapshotBeforeChange: true,
        allowedKeys: [],
        validate: isPlainObject,
      },
    ]),
  ),
);

@Injectable()
export class GodConfigurationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly registry: RegistryService,
  ) {}

  private getMutationPolicy(stableId: string): GodConfigurationPolicy {
    const policy = GOD_CONFIGURATION_POLICIES[stableId];
    if (!policy) {
      throw new BadRequestException('Configuration ' + stableId + ' has no typed God Configuration policy.');
    }
    if (!GOD_CONFIGURATION_MUTATION_ALLOWLIST.has(stableId) || !policy.editable || policy.allowedKeys.length === 0) {
      throw new BadRequestException('Configuration ' + stableId + ' is not on the approved God Configuration mutation allowlist.');
    }
    return policy;
  }

  private validatePolicyValue(policy: GodConfigurationPolicy, value: unknown): void {
    if (!policy.validate(value)) {
      throw new BadRequestException('Configuration ' + policy.stableId + ' must match its registered ' + policy.valueType + ' value schema.');
    }
    const objectValue = value as Record<string, unknown>;
    const unsupported = Object.keys(objectValue).filter((key) => !policy.allowedKeys.includes(key));
    if (unsupported.length > 0) {
      throw new BadRequestException('Configuration ' + policy.stableId + ' contains unsupported field(s): ' + unsupported.join(', ') + '.');
    }
  }

  async onModuleInit(): Promise<void> {
    for (const [stableId, category, name, description] of DEFINITIONS) {
      const policy = GOD_CONFIGURATION_POLICIES[stableId];
      if (!policy) throw new Error('Missing typed God Configuration policy for ' + stableId + '.');
      const editable = policy.editable && GOD_CONFIGURATION_MUTATION_ALLOWLIST.has(stableId);
      await this.prisma.godConfiguration.upsert({
        where: { stableId },
        create: {
          stableId,
          category,
          name,
          description,
          currentValue: {},
          valueType: policy.valueType,
          defaultValue: {},
          editable,
          godOnly: true,
          riskLevel: policy.riskLevel,
          approvalRequired: policy.approvalRequired,
          snapshotBeforeChange: policy.snapshotBeforeChange,
          ownerSource: 'GOD_MODE_ARCHITECTURE',
        },
        update: {
          category,
          name,
          description,
          valueType: policy.valueType,
          editable,
          riskLevel: policy.riskLevel,
          approvalRequired: policy.approvalRequired,
          snapshotBeforeChange: policy.snapshotBeforeChange,
          ownerSource: 'GOD_MODE_ARCHITECTURE',
        },
      });
    }
  }

  async list(category?: string) {
    return this.prisma.godConfiguration.findMany({
      where: category ? { category } : undefined,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: {
        dependencies: { select: { dependsOnId: true, relationship: true } },
        dependents: { select: { configurationId: true, relationship: true } },
      },
    });
  }

  async get(stableId: string) {
    const item = await this.prisma.godConfiguration.findUnique({
      where: { stableId },
      include: {
        dependencies: { include: { dependsOn: { select: { stableId: true, name: true, category: true } } } },
        dependents: { include: { configuration: { select: { stableId: true, name: true, category: true } } } },
      },
    });
    if (!item) throw new NotFoundException(`God configuration ${stableId} not found.`);
    return item;
  }

  async update(stableId: string, value: unknown, actorId: string, reason: string) {
    const normalizedReason = reason?.trim();
    if (!normalizedReason || normalizedReason.length < 8 || normalizedReason.length > 500) {
      throw new BadRequestException('A meaningful God configuration change reason (8-500 characters) is required.');
    }
    const policy = this.getMutationPolicy(stableId);
    this.validatePolicyValue(policy, value);
    if (policy.approvalRequired) {
      throw new BadRequestException(`Configuration ${stableId} requires independent approval; submit a version-bound proposal before changing it.`);
    }
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.godConfiguration.findUnique({ where: { stableId } });
      if (!item) throw new NotFoundException(`God configuration ${stableId} not found.`);
      if (!item.editable || !policy.editable) throw new BadRequestException(`Configuration ${stableId} is metadata-only and cannot be changed yet.`);
      if (item.approvalRequired || policy.approvalRequired) throw new BadRequestException(`Configuration ${stableId} requires independent approval; submit a version-bound proposal before changing it.`);
      if (item.godOnly === false) throw new BadRequestException('God-only registry items cannot be delegated by this endpoint.');

      const currentValue = value as Prisma.InputJsonValue;
      if (item.snapshotBeforeChange && policy.snapshotBeforeChange) {
        await tx.godConfigurationSnapshot.create({
          data: {
            stableId: item.stableId,
            configurationId: item.id,
            version: item.version,
            value: item.currentValue as Prisma.InputJsonValue,
            actorId,
            reason: normalizedReason,
          },
        });
      }
      const updated = await tx.godConfiguration.update({
        where: { stableId },
        data: {
          currentValue,
          version: { increment: 1 },
          lastActorId: actorId,
          lastChangedAt: new Date(),
        },
      });
      await this.audit.createInTransaction(tx, {
        actorId,
        action: 'GOD_CONFIGURATION_UPDATED',
        resourceType: 'GOD_CONFIGURATION',
        resourceId: updated.id,
        description: `God configuration ${stableId} updated.`,
        metadata: {
          stableId,
          version: updated.version,
          snapshotRequired: item.snapshotBeforeChange,
          healthCheckRequired: true,
          reason: normalizedReason,
        },
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async requestApproval(
    stableId: string,
    action: 'UPDATE' | 'ROLLBACK',
    actorId: string,
    reason: string,
    value?: unknown,
    targetSnapshotVersion?: number,
  ) {
    const normalizedReason = reason?.trim();
    if (!normalizedReason || normalizedReason.length < 8 || normalizedReason.length > 500) {
      throw new BadRequestException('A meaningful approval request reason (8-500 characters) is required.');
    }
    if (action !== 'UPDATE' && action !== 'ROLLBACK') {
      throw new BadRequestException('Unsupported configuration approval action.');
    }
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.godConfiguration.findUnique({ where: { stableId } });
      if (!item) throw new NotFoundException('God configuration ' + stableId + ' not found.');
      const policy = this.getMutationPolicy(stableId);
      if (!policy.approvalRequired || !item.editable || !item.approvalRequired) {
        throw new BadRequestException('This configuration is not enabled for approval-based changes.');
      }
      if (item.lifecycle !== 'ACTIVE') throw new BadRequestException('Inactive configuration cannot be changed.');
      let proposedValue = value as Prisma.InputJsonValue;
      if (action === 'ROLLBACK') {
        if (!Number.isInteger(targetSnapshotVersion) || Number(targetSnapshotVersion) < 1) {
          throw new BadRequestException('A valid target snapshot version is required.');
        }
        const snapshot = await tx.godConfigurationSnapshot.findFirst({
          where: { configurationId: item.id, version: targetSnapshotVersion },
          orderBy: { createdAt: 'desc' },
        });
        if (!snapshot) throw new NotFoundException('Snapshot ' + stableId + '@' + targetSnapshotVersion + ' not found.');
        proposedValue = snapshot.value as Prisma.InputJsonValue;
      } else if (value === undefined) {
        throw new BadRequestException('A proposed configuration value is required.');
      }
      this.validatePolicyValue(policy, proposedValue);
      const pending = await tx.godConfigurationApproval.findFirst({
        where: { configurationId: item.id, status: 'PENDING' },
        select: { id: true },
      });
      if (pending) throw new BadRequestException('A pending approval already exists for this configuration.');
      const request = await tx.godConfigurationApproval.create({
        data: {
          configurationId: item.id, stableId, action, requestedVersion: item.version,
          proposedValue, targetSnapshotVersion: action === 'ROLLBACK' ? targetSnapshotVersion : null,
          reason: normalizedReason, requestedById: actorId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      await this.audit.createInTransaction(tx, {
        actorId, action: 'GOD_CONFIGURATION_APPROVAL_REQUESTED',
        resourceType: 'GOD_CONFIGURATION_APPROVAL', resourceId: request.id,
        description: 'Independent approval requested for ' + stableId + '.',
        metadata: { stableId, action, requestedVersion: item.version, targetSnapshotVersion: request.targetSnapshotVersion, reason: normalizedReason },
      });
      return request;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async listPendingApprovals() {
    return this.prisma.godConfigurationApproval.findMany({
      where: { status: 'PENDING' },
      include: {
        configuration: { select: { stableId: true, name: true, category: true, riskLevel: true, version: true } },
        requestedBy: { select: { id: true, name: true, email: true, role: true, authorityTier: true } },
      },
      orderBy: { requestedAt: 'asc' },
    });
  }

  async decideApproval(
    approvalId: string,
    approverId: string,
    decision: 'APPROVE' | 'REJECT',
    decisionReason: string,
  ) {
    const normalizedReason = decisionReason?.trim();
    if (!normalizedReason || normalizedReason.length < 8 || normalizedReason.length > 500) {
      throw new BadRequestException('A meaningful independent approval decision reason (8-500 characters) is required.');
    }
    if (decision !== 'APPROVE' && decision !== 'REJECT') {
      throw new BadRequestException('Decision must be APPROVE or REJECT.');
    }
    return this.prisma.$transaction(async (tx) => {
      const approval = await tx.godConfigurationApproval.findUnique({
        where: { id: approvalId }, include: { configuration: true },
      });
      if (!approval || approval.status !== 'PENDING') {
        throw new NotFoundException('Pending configuration approval was not found.');
      }
      if (approval.requestedById === approverId) {
        throw new BadRequestException('The requester cannot approve or reject their own change.');
      }
      const requester = await tx.user.findUnique({
        where: { id: approval.requestedById }, select: { role: true, authorityTier: true, status: true },
      });
      if (!requester || requester.status !== 'ACTIVE' || requester.role !== 'SUPER_ADMIN' || requester.authorityTier !== 'SYSTEM_GOD') {
        throw new BadRequestException('The requesting account no longer holds active SYSTEM_GOD authority.');
      }
      const approver = await tx.user.findUnique({
        where: { id: approverId }, select: { role: true, authorityTier: true, status: true },
      });
      if (!approver || approver.status !== 'ACTIVE' || approver.role !== 'SUPER_ADMIN' || approver.authorityTier !== 'ADMINISTRATIVE') {
        throw new BadRequestException('An independent active administrative Super Admin is required.');
      }
      if (approval.expiresAt && approval.expiresAt <= new Date()) {
        const expired = await tx.godConfigurationApproval.update({
          where: { id: approval.id },
          data: { status: 'EXPIRED', decidedById: approverId, decidedAt: new Date(), decisionReason: normalizedReason },
        });
        await this.audit.createInTransaction(tx, {
          actorId: approverId, action: 'GOD_CONFIGURATION_APPROVAL_EXPIRED',
          resourceType: 'GOD_CONFIGURATION_APPROVAL', resourceId: approval.id,
          description: 'Expired configuration approval request closed.',
          metadata: { stableId: approval.stableId, requesterId: approval.requestedById },
        });
        return expired;
      }
      if (decision === 'REJECT') {
        const rejected = await tx.godConfigurationApproval.update({
          where: { id: approval.id },
          data: { status: 'REJECTED', decidedById: approverId, decidedAt: new Date(), decisionReason: normalizedReason },
        });
        await this.audit.createInTransaction(tx, {
          actorId: approverId, action: 'GOD_CONFIGURATION_APPROVAL_REJECTED',
          resourceType: 'GOD_CONFIGURATION_APPROVAL', resourceId: approval.id,
          description: 'Independent approval rejected for ' + approval.stableId + '.',
          metadata: { requesterId: approval.requestedById, reason: normalizedReason },
        });
        return rejected;
      }
      const item = approval.configuration;
      if (approval.stableId !== item.stableId) {
        throw new BadRequestException('Approval stable ID does not match its configuration record.');
      }
      const policy = this.getMutationPolicy(item.stableId);
      if (!policy.approvalRequired || !item.editable || !item.approvalRequired) {
        throw new BadRequestException('This configuration is no longer enabled for approval-based changes.');
      }
      if (item.version !== approval.requestedVersion || item.lifecycle !== 'ACTIVE') {
        throw new BadRequestException('Configuration changed after this request. Submit a new approval against the current version.');
      }
      this.validatePolicyValue(policy, approval.proposedValue);
      if (item.snapshotBeforeChange && policy.snapshotBeforeChange) {
        await tx.godConfigurationSnapshot.create({
          data: {
            stableId: item.stableId, configurationId: item.id, version: item.version,
            value: item.currentValue as Prisma.InputJsonValue, actorId: approverId,
            reason: 'PRE_APPROVED_' + approval.action + ': ' + normalizedReason,
          },
        });
      }
      const updated = await tx.godConfiguration.update({
        where: { id: item.id },
        data: {
          currentValue: approval.proposedValue as Prisma.InputJsonValue,
          version: { increment: 1 }, lastActorId: approverId, lastChangedAt: new Date(),
        },
      });
      const decided = await tx.godConfigurationApproval.update({
        where: { id: approval.id },
        data: {
          status: 'APPROVED', decidedById: approverId, decidedAt: new Date(),
          decisionReason: normalizedReason, appliedAt: new Date(), resultVersion: updated.version,
        },
      });
      await this.audit.createInTransaction(tx, {
        actorId: approverId, action: 'GOD_CONFIGURATION_APPROVAL_APPLIED',
        resourceType: 'GOD_CONFIGURATION', resourceId: item.id,
        description: 'Independently approved ' + approval.action.toLowerCase() + ' applied to ' + item.stableId + '.',
        metadata: {
          approvalId: approval.id, requesterId: approval.requestedById,
          requestedVersion: approval.requestedVersion, appliedVersion: updated.version,
          targetSnapshotVersion: approval.targetSnapshotVersion, requestReason: approval.reason,
          decisionReason: normalizedReason,
        },
      });
      return { approval: decided, configuration: updated };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async getValidationPolicy() {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'validation.policy' } });
    return setting?.value ?? { defaults: { emailDuplicate: 'BLOCK', mobileDuplicate: 'TRANSFER_REQUIRED', combinationDuplicate: 'BLOCK', fields: {} }, modules: {}, resources: {} };
  }

  async updateValidationPolicy(value: unknown, actorId: string, reason: string) {
    const normalizedReason = reason?.trim();
    if (!normalizedReason || normalizedReason.length < 8 || normalizedReason.length > 500) {
      throw new BadRequestException('A meaningful validation-policy change reason (8-500 characters) is required.');
    }
    const object = value as {
      defaults?: Record<string, unknown>;
      modules?: Record<string, unknown>;
      resources?: Record<string, unknown>;
    } | null;
    if (!object || typeof object !== 'object') throw new BadRequestException('Validation policy must be an object.');
    const allowed = ['ALLOW', 'WARNING', 'BLOCK', 'TRANSFER_REQUIRED', 'CONFIRM_REQUIRED'];
    const validateActions = (rules: Record<string, unknown> | undefined) => {
      if (!rules) return;
      for (const [key, action] of Object.entries(rules)) {
        if (!['emailDuplicate', 'mobileDuplicate', 'combinationDuplicate'].includes(key)) throw new BadRequestException('Unsupported validation policy key: ' + key);
        if (typeof action !== 'string' || !allowed.includes(action)) throw new BadRequestException('Unsupported validation action for ' + key + '.');
      }
    };
    validateActions(object.defaults);
    const validateFieldPolicies = (scope: string, policies: Record<string, unknown> | undefined) => {
      for (const [fieldName, rules] of Object.entries(policies ?? {})) {
        const field = this.registry.getField(fieldName);
        if (!field) throw new BadRequestException('Unknown Registry field: ' + fieldName + '.');
        if (!rules || typeof rules !== 'object' || Array.isArray(rules)) throw new BadRequestException(scope + ' field policy for ' + fieldName + ' must be an object.');
        const allowedFields = new Set(field.overridableValidation ?? []);
        for (const key of Object.keys(rules as Record<string, unknown>)) {
          if (!allowedFields.has(key as keyof NonNullable<typeof field.validation>)) {
            throw new BadRequestException('Field ' + fieldName + ' does not permit God override ' + key + '.');
          }
        }
      }
    };
    validateFieldPolicies('Default', object.defaults?.fields as Record<string, unknown> | undefined);
    for (const [moduleKey, rules] of Object.entries(object.modules ?? {})) {
      if (!moduleKey.trim() || !rules || typeof rules !== 'object' || Array.isArray(rules)) throw new BadRequestException('Module validation policies must be objects.');
      validateActions(rules as Record<string, unknown>);
      validateFieldPolicies('Module ' + moduleKey, (rules as { fields?: Record<string, unknown> }).fields);
    }
    for (const [resourceKey, rules] of Object.entries(object.resources ?? {})) {
      if (!resourceKey.trim() || !this.registry.get(resourceKey)) throw new BadRequestException('Unknown Registry resource: ' + resourceKey + '.');
      if (!rules || typeof rules !== 'object' || Array.isArray(rules)) throw new BadRequestException('Resource validation policies must be objects.');
      validateFieldPolicies('Resource ' + resourceKey, (rules as { fields?: Record<string, unknown> }).fields);
    }
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.systemSetting.findUnique({ where: { key: 'validation.policy' } });
      const data = { value: value as Prisma.InputJsonValue, category: 'validation', label: 'Site-wide and module-specific validation policy', editable: true, updatedById: actorId };
      if (existing) {
        await tx.systemSetting.update({ where: { key: 'validation.policy' }, data });
      } else {
        await tx.systemSetting.create({ data: { id: 'validation-policy', key: 'validation.policy', ...data } });
      }
      await this.audit.createInTransaction(tx, {
        actorId,
        action: 'VALIDATION_POLICY_UPDATED',
        resourceType: 'SYSTEM_SETTING',
        resourceId: existing?.id ?? 'validation-policy',
        description: 'God Mode validation policy updated.',
        metadata: { reason: normalizedReason, policy: value as Prisma.InputJsonValue },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    await this.registry.refreshValidationPolicy();
    return this.getValidationPolicy();
  }

  async snapshots(stableId: string) {
    const item = await this.prisma.godConfiguration.findUnique({ where: { stableId }, select: { id: true } });
    if (!item) throw new NotFoundException(`God configuration ${stableId} not found.`);
    return this.prisma.godConfigurationSnapshot.findMany({ where: { configurationId: item.id }, orderBy: { version: 'desc' } });
  }

  async rollback(stableId: string, version: number, actorId: string, reason: string) {
    const normalizedReason = reason?.trim();
    if (!normalizedReason || normalizedReason.length < 8 || normalizedReason.length > 500) {
      throw new BadRequestException('A meaningful God configuration rollback reason (8-500 characters) is required.');
    }
    const policy = this.getMutationPolicy(stableId);
    if (policy.approvalRequired) {
      throw new BadRequestException(`Configuration ${stableId} requires independent approval; submit a version-bound rollback request before restoring it.`);
    }
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.godConfiguration.findUnique({ where: { stableId } });
      if (!item) throw new NotFoundException(`God configuration ${stableId} not found.`);
      if (!item.editable || !policy.editable) throw new BadRequestException(`Configuration ${stableId} is metadata-only and cannot be rolled back.`);
      if (item.approvalRequired || policy.approvalRequired) throw new BadRequestException(`Configuration ${stableId} requires independent approval; submit a version-bound rollback request before restoring it.`);
      const snapshot = await tx.godConfigurationSnapshot.findFirst({
        where: { configurationId: item.id, version },
        orderBy: { createdAt: 'desc' },
      });
      if (!snapshot) throw new NotFoundException(`Snapshot ${stableId}@${version} not found.`);
      this.validatePolicyValue(policy, snapshot.value);

      if (item.snapshotBeforeChange && policy.snapshotBeforeChange) {
        await tx.godConfigurationSnapshot.create({
          data: {
            stableId,
          configurationId: item.id,
          version: item.version,
          value: item.currentValue as Prisma.InputJsonValue,
          actorId,
            reason: `PRE_ROLLBACK_FROM_${item.version}: ${normalizedReason}`,
          },
        });
      }
      const updated = await tx.godConfiguration.update({
        where: { stableId },
        data: {
          currentValue: snapshot.value as Prisma.InputJsonValue,
          version: { increment: 1 },
          lastActorId: actorId,
          lastChangedAt: new Date(),
        },
      });
      await this.audit.createInTransaction(tx, {
        actorId,
        action: 'GOD_CONFIGURATION_ROLLBACK',
        resourceType: 'GOD_CONFIGURATION',
        resourceId: item.id,
        description: `God configuration ${stableId} rolled back to version ${version}.`,
        metadata: {
          stableId,
          fromVersion: item.version,
          targetVersion: version,
          newVersion: updated.version,
          reason: normalizedReason,
        },
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
