import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { ResourceDefinition } from '../../resource-definition.interface';

export const marketplaceBuyerProfileResource: ResourceDefinition = {
  name: 'marketplaceBuyerProfile',
  module: 'marketplace',
  model: 'MarketplaceBuyerProfile',
  ownerField: 'userId',
  fields: {
    buyerType: { definition: 'marketplaceBuyerType' },
    purchasePurpose: { definition: 'marketplaceBuyerPurchasePurpose' },
    businessName: { definition: 'marketplaceBuyerBusinessName' },
    regionLabel: { definition: 'marketplaceBuyerRegionLabel' },
    operationScale: { definition: 'marketplaceBuyerOperationScale' },
    cropInterests: { definition: 'marketplaceBuyerCropInterests' },
    moduleTargets: { definition: 'marketplaceBuyerModuleTargets' },
    crossModuleConsent: { definition: 'marketplaceBuyerCrossModuleConsent' },
  },
  sortableFields: ['updatedAt', 'createdAt'],
  defaultSort: 'updatedAt:desc',
  capabilities: [AuthorizationAction.READ, AuthorizationAction.CREATE, AuthorizationAction.UPDATE].map(action => ({
    action,
    scopes: [AuthorizationScope.OWN],
  })),
  permissions: ['READ', 'CREATE', 'UPDATE'],
  scopes: ['OWN'],
  features: ['explicit-cross-module-consent', 'audit-history'],
  softDelete: false,
};
