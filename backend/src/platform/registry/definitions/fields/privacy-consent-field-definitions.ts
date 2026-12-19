import { FieldDefinition } from '../../field-definition.interface';
export const PRIVACY_CONSENT_FIELD_DEFINITIONS: FieldDefinition[] = [
  { name: 'privacyConsentPurpose', type: 'enum', description: 'Purpose for platform-wide user privacy consent.', validation: { required: true, enumValues: ['AI_ASSISTANCE', 'CROSS_MODULE_DATA_SHARING', 'ANALYTICS', 'PROMOTIONAL_COMMUNICATIONS'] }, overrideMode: 'FIXED' },
  { name: 'privacyConsentDecision', type: 'enum', description: 'Append-only privacy consent decision.', validation: { required: true, enumValues: ['GRANTED', 'REVOKED'] }, overrideMode: 'FIXED' },
  { name: 'privacyConsentPolicyVersion', type: 'string', description: 'Server-controlled consent notice version.', validation: { required: true, maxLength: 40 }, overrideMode: 'FIXED' },
  { name: 'privacyConsentSource', type: 'string', description: 'Origin of the consent event.', validation: { required: true, maxLength: 40 }, overrideMode: 'FIXED' },
  { name: 'privacyConsentNote', type: 'string', description: 'Optional context for a consent change.', validation: { required: false, maxLength: 300 }, normalization: { trim: true }, overrideMode: 'FIXED' },
  { name: 'privacyConsentActorId', type: 'string', description: 'Authenticated actor who made the decision.', validation: { required: true, maxLength: 128 }, overrideMode: 'FIXED' },
  { name: 'privacyConsentUserId', type: 'string', description: 'Owner of the consent history.', validation: { required: true, maxLength: 128 }, overrideMode: 'FIXED' },
];
