import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import type { ResourceDefinition } from '../../resource-definition.interface';

export const moduleLifecycleResource: ResourceDefinition = {
  name: 'moduleLifecycle',
  module: 'platform',
  model: 'SystemSetting',
  fields: {
    moduleId: { definition: 'moduleLifecycleModuleId' },
    lifecycle: { definition: 'moduleLifecycleState' },
    reason: { definition: 'moduleLifecycleReason' },
    version: { definition: 'moduleLifecycleVersion' },
    changedAt: { definition: 'moduleLifecycleChangedAt' },
  },
  searchableFields: ['moduleId', 'lifecycle'],
  sortableFields: ['moduleId', 'lifecycle', 'changedAt'],
  defaultSort: 'moduleId:asc',
  capabilities: [
    { action: AuthorizationAction.READ, scopes: [AuthorizationScope.GLOBAL] },
    { action: AuthorizationAction.UPDATE, scopes: [AuthorizationScope.GLOBAL] },
  ],
  permissions: ['READ', 'UPDATE'],
  scopes: [AuthorizationScope.GLOBAL],
  features: ['dependency-aware', 'versioned', 'reason-required', 'audited', 'rollback-safe'],
  softDelete: false,
};
