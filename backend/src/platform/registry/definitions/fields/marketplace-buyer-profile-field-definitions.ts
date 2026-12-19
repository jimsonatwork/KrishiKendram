import { FieldDefinition } from '../../field-definition.interface';

const BUYER_TYPES = ['FARMER', 'BUSINESS', 'COMMISSION_AGENT', 'BROKER', 'HOUSEHOLD', 'INPUT_RETAILER', 'SERVICE_PROVIDER', 'OTHER'] as const;
const PURCHASE_PURPOSES = ['FARMING', 'BUSINESS_USE', 'RESALE', 'COMMISSION', 'BROKERAGE', 'HOUSEHOLD', 'MIXED'] as const;
const MODULE_TARGETS = ['marketplace', 'farms', 'crops', 'livestock', 'inventory', 'finance'] as const;

export const MARKETPLACE_BUYER_PROFILE_FIELD_DEFINITIONS: readonly FieldDefinition[] = [
  { name: 'marketplaceBuyerType', type: 'enum', description: 'Buyer persona.', validation: { required: true, enumValues: BUYER_TYPES }, overrideMode: 'FIXED' },
  { name: 'marketplaceBuyerPurchasePurpose', type: 'enum', description: 'Buyer purchase purpose.', validation: { required: true, enumValues: PURCHASE_PURPOSES }, overrideMode: 'FIXED' },
  { name: 'marketplaceBuyerBusinessName', type: 'string', description: 'Optional buyer business name.', validation: { required: false, maxLength: 160 }, normalization: { trim: true }, overrideMode: 'EXTENDABLE', overridableValidation: ['maxLength'] },
  { name: 'marketplaceBuyerRegionLabel', type: 'string', description: 'Optional buyer region label.', validation: { required: false, maxLength: 160 }, normalization: { trim: true }, overrideMode: 'EXTENDABLE', overridableValidation: ['maxLength'] },
  { name: 'marketplaceBuyerOperationScale', type: 'string', description: 'Optional buyer operation scale.', validation: { required: false, maxLength: 80 }, normalization: { trim: true }, overrideMode: 'EXTENDABLE', overridableValidation: ['maxLength'] },
  { name: 'marketplaceBuyerCropInterests', type: 'array', description: 'Buyer crop interests.', validation: { required: false, maxItems: 30, itemType: 'string', itemMaxLength: 80 }, overrideMode: 'FIXED' },
  { name: 'marketplaceBuyerModuleTargets', type: 'array', description: 'Explicit cross-module buyer-profile sharing targets.', validation: { required: false, maxItems: 6, itemType: 'enum', itemEnumValues: MODULE_TARGETS }, overrideMode: 'FIXED' },
  { name: 'marketplaceBuyerCrossModuleConsent', type: 'boolean', description: 'Explicit consent to share selected buyer profile context across KK modules.', validation: { required: false }, overrideMode: 'FIXED' },
];
