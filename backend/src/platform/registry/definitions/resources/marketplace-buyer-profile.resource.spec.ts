import { MARKETPLACE_BUYER_PROFILE_FIELD_DEFINITIONS } from '../fields/marketplace-buyer-profile-field-definitions';
import { marketplaceBuyerProfileResource } from './marketplace-buyer-profile.resource';
import { FieldValidationService } from '../../field-validation.service';

describe('Marketplace buyer profile Registry contract', () => {
  const validator = new FieldValidationService();
  const definitions = new Map(MARKETPLACE_BUYER_PROFILE_FIELD_DEFINITIONS.map(field => [field.name, field]));

  it('registers buyer profile as an owner-scoped resource with explicit consent fields', () => {
    expect(marketplaceBuyerProfileResource).toMatchObject({
      name: 'marketplaceBuyerProfile',
      module: 'marketplace',
      model: 'MarketplaceBuyerProfile',
      ownerField: 'userId',
      permissions: ['READ', 'CREATE', 'UPDATE'],
      scopes: ['OWN'],
    });
    expect(marketplaceBuyerProfileResource.fields).toHaveProperty('moduleTargets');
    expect(marketplaceBuyerProfileResource.fields).toHaveProperty('crossModuleConsent');
  });

  it('validates module targets and crop interests through central array contracts', () => {
    expect(validator.validate(definitions.get('marketplaceBuyerModuleTargets')!, ['farms', 'finance']).valid).toBe(true);
    expect(validator.validate(definitions.get('marketplaceBuyerModuleTargets')!, ['external']).valid).toBe(false);
    expect(validator.validate(definitions.get('marketplaceBuyerCropInterests')!, ['paddy', 'wheat']).valid).toBe(true);
    expect(validator.validate(definitions.get('marketplaceBuyerCropInterests')!, ['x'.repeat(81)]).valid).toBe(false);
    expect(validator.validate(definitions.get('marketplaceBuyerCropInterests')!, new Array(31).fill('paddy')).valid).toBe(false);
  });
});
