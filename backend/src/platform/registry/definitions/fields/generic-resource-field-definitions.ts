import { FieldDefinition } from '../../field-definition.interface';

/** Shared field contract used by resources that expose a canonical display name. */
export const GENERIC_RESOURCE_NAME_FIELD_DEFINITION: FieldDefinition = {
  name: 'name',
  type: 'string',
  description: 'Generic resource name.',
  validation: {
    required: false,
    minLength: 1,
    maxLength: 200,
  },
  normalization: {
    trim: true,
  },
  overrideMode: 'EXTENDABLE',
  overridableValidation: ['required', 'minLength', 'maxLength', 'pattern'],
};
