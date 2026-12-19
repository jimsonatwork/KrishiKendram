import { CropSeason, CropStatus } from '@prisma/client';
import { FieldDefinition } from '../../field-definition.interface';

export const CROP_FIELD_DEFINITIONS: readonly FieldDefinition[] = [
  {
    name: 'cropSeason',
    type: 'enum',
    description: 'Canonical crop season values.',
    validation: { required: false, enumValues: Object.values(CropSeason) },
    overrideMode: 'FIXED',
  },
  {
    name: 'cropStatus',
    type: 'enum',
    description: 'Canonical crop lifecycle stages.',
    validation: { required: false, enumValues: Object.values(CropStatus) },
    overrideMode: 'FIXED',
  },
  {
    name: 'cropVariety',
    type: 'string',
    description: 'Crop variety or cultivar.',
    validation: { required: false },
    normalization: { trim: true },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'minLength', 'maxLength', 'pattern'],
  },
  {
    name: 'cropSowingDate',
    type: 'date',
    description: 'Crop sowing or planting date.',
    validation: { required: false },
    overrideMode: 'FIXED',
  },
  {
    name: 'cropHarvestDate',
    type: 'date',
    description: 'Expected or actual crop harvest date.',
    validation: { required: false },
    overrideMode: 'FIXED',
  },
  {
    name: 'cropArea',
    type: 'number',
    description: 'Area allocated to this crop.',
    validation: { required: false, min: 0 },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['min', 'max'],
  },
  {
    name: 'cropUnit',
    type: 'string',
    description: 'Unit used for the crop area.',
    validation: { required: false },
    normalization: { trim: true },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'minLength', 'maxLength', 'pattern'],
  },
  {
    name: 'cropNotes',
    type: 'string',
    description: 'Farmer notes for the crop record.',
    validation: { required: false },
    normalization: { trim: true },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'minLength', 'maxLength', 'pattern'],
  },
];
