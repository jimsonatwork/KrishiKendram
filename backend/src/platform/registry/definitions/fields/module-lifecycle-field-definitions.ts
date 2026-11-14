import type { FieldDefinition } from '../../field-definition.interface';

export const MODULE_LIFECYCLE_FIELD_DEFINITIONS: readonly FieldDefinition[] = [
  {
    name: 'moduleLifecycleModuleId',
    type: 'string',
    description: 'Canonical Registry module identifier.',
    validation: { required: true, minLength: 1, maxLength: 80, pattern: '^[a-z][a-z0-9-]*$' },
    normalization: { trim: true, lowercase: true },
    overrideMode: 'FIXED',
  },
  {
    name: 'moduleLifecycleState',
    type: 'enum',
    description: 'Governed module lifecycle state.',
    validation: { required: true, enumValues: ['ACTIVE', 'DISABLED', 'DEPRECATED'] },
    overrideMode: 'FIXED',
  },
  {
    name: 'moduleLifecycleReason',
    type: 'string',
    description: 'Actor-provided reason for a lifecycle transition or rollback.',
    validation: { required: true, minLength: 8, maxLength: 500 },
    normalization: { trim: true },
    overrideMode: 'FIXED',
  },
  {
    name: 'moduleLifecycleVersion',
    type: 'number',
    description: 'Monotonic version for the canonical module lifecycle setting.',
    validation: { required: true, min: 1, integer: true },
    overrideMode: 'FIXED',
  },
  {
    name: 'moduleLifecycleChangedAt',
    type: 'datetime',
    description: 'Timestamp of the most recent governed module lifecycle transition.',
    validation: { required: true },
    overrideMode: 'FIXED',
  },
];
