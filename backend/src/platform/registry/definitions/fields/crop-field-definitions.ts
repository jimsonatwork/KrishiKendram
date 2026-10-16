import { CropSeason, CropStatus } from '@prisma/client';
import { FieldDefinition } from '../../field-definition.interface';

const stringField = (
  name: string,
  description: string,
  required = false,
): FieldDefinition => ({
  name,
  type: 'string',
  description,
  validation: { required, minLength: required ? 1 : undefined, maxLength: 500 },
  normalization: { trim: true },
  overrideMode: 'EXTENDABLE',
  overridableValidation: ['required', 'minLength', 'maxLength', 'pattern'],
});

export const CROP_FIELD_DEFINITIONS: readonly FieldDefinition[] = [
  stringField('cropFarmId', 'Farm that owns this crop record.', true),
  stringField('cropName', 'Crop name, for example paddy.', true),
  stringField('cropVariety', 'Crop variety or cultivar.'),
  {
    name: 'cropSeason',
    type: 'enum',
    description: 'Growing season for this crop.',
    validation: { required: true, enumValues: Object.values(CropSeason) },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'enumValues'],
  },
  {
    name: 'cropStatus',
    type: 'enum',
    description: 'Crop lifecycle status.',
    validation: { required: false, enumValues: Object.values(CropStatus) },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'enumValues'],
  },
  {
    name: 'cropSowingDate',
    type: 'date',
    description: 'Date the crop was sown or planted.',
    validation: { required: false },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required'],
  },
  {
    name: 'cropHarvestDate',
    type: 'date',
    description: 'Expected or actual harvest date.',
    validation: { required: false },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required'],
  },
  {
    name: 'cropArea',
    type: 'number',
    description: 'Area occupied by this crop.',
    validation: { required: false, min: 0 },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'min', 'max'],
  },
  stringField('cropUnit', 'Unit used for the crop area.'),
  stringField('cropNotes', 'Additional crop observations and notes.'),
];
