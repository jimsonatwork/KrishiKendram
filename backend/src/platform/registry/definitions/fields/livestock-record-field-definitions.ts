import { LivestockRecordType } from '@prisma/client';
import { FieldDefinition } from '../../field-definition.interface';

const text = (name: string, maxLength: number, required = false, minLength?: number): FieldDefinition => ({
  name,
  type: 'string',
  description: name,
  validation: { required, ...(minLength === undefined ? {} : { minLength }), maxLength },
  normalization: { trim: true },
  overrideMode: 'EXTENDABLE',
  overridableValidation: ['required', 'minLength', 'maxLength', 'pattern'],
});

export const LIVESTOCK_RECORD_FIELD_DEFINITIONS: readonly FieldDefinition[] = [
  {
    name: 'livestockRecordType',
    type: 'enum',
    description: 'Canonical livestock operational record type.',
    validation: { required: true, enumValues: Object.values(LivestockRecordType) },
    overrideMode: 'FIXED',
  },
  text('livestockRecordDescription', 1000, true, 1),
  text('livestockRecordUnit', 40),
  text('livestockRecordReference', 200),
  text('livestockRecordNotes', 2000),
  {
    name: 'livestockRecordQuantity',
    type: 'number',
    description: 'Livestock record quantity',
    validation: { required: false, min: 0.000001 },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'min', 'max'],
  },
  {
    name: 'livestockRecordRecordedAt',
    type: 'datetime',
    description: 'When the livestock operational event was recorded or observed.',
    validation: { required: true },
    overrideMode: 'FIXED',
  },
  {
    name: 'livestockRecordNextDueAt',
    type: 'datetime',
    description: 'Optional follow-up due date for a livestock operational event.',
    validation: { required: false },
    overrideMode: 'FIXED',
  },
];
