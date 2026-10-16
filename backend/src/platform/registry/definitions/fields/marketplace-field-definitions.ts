import { FieldDefinition } from '../../field-definition.interface';

const text = (
  name: string,
  maxLength: number,
  required = false,
): FieldDefinition => ({
  name,
  type: 'string',
  description: name,
  validation: { required, maxLength },
  normalization: { trim: true },
  overrideMode: 'EXTENDABLE',
  overridableValidation: ['required', 'minLength', 'maxLength', 'pattern'],
});

export const MARKETPLACE_FIELD_DEFINITIONS: readonly FieldDefinition[] = [
  {
    name: 'marketplaceResourceType',
    type: 'enum',
    description: 'Marketplace resource type.',
    validation: { required: true, enumValues: ['farmAsset', 'crop', 'livestock'] },
    overrideMode: 'FIXED',
  },
  text('marketplaceResourceId', 100, true),
  text('marketplaceListingTitle', 200, true),
  text('marketplaceListingDescription', 2000),
  text('marketplaceListingUnit', 40),
  text('marketplaceListingCurrency', 3),
  {
    name: 'marketplaceListingQuantity',
    type: 'number',
    description: 'Listing quantity',
    validation: { required: false, min: 0 },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'min', 'max'],
  },
  {
    name: 'marketplaceListingPrice',
    type: 'number',
    description: 'Listing price',
    validation: { required: false, min: 0 },
    overrideMode: 'EXTENDABLE',
    overridableValidation: ['required', 'min', 'max'],
  },
];
