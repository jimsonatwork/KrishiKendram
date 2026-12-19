import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { ResourceDefinition } from '../../resource-definition.interface';
import { marketplaceParticipantCapability } from '../marketplace-role-grants';

export const marketplaceListingResource: ResourceDefinition = {
  name: 'marketplaceListing',
  module: 'marketplace',
  model: 'MarketplaceListing',
  ownerField: 'sellerId',
  fields: {
    resourceType: { definition: 'marketplaceResourceType' },
    resourceId: { definition: 'marketplaceResourceId' },
    offeringType: { definition: 'marketplaceListingOfferingType' },
    sourceModule: { definition: 'marketplaceListingSourceModule' },
    sourceEntityId: { definition: 'marketplaceListingSourceEntityId' },
    contextPolicyKey: { definition: 'marketplaceListingContextPolicyKey' },
    offeringDetails: { definition: 'marketplaceListingOfferingDetails' },
    category: { definition: 'marketplaceListingCategory' },
    imageUrls: { definition: 'marketplaceListingImageUrl' },
    videoUrls: { definition: 'marketplaceListingVideoUrl' },
    externalLinks: { definition: 'marketplaceListingExternalLink' },
    title: { definition: 'marketplaceListingTitle' },
    description: { definition: 'marketplaceListingDescription' },
    quantity: { definition: 'marketplaceListingQuantity' },
    minOrderQuantity: { definition: 'marketplaceListingMinimumOrderQuantity' },
    sellerJurisdictionCode: { definition: 'marketplaceListingSellerJurisdictionCode' },
    priceTierMinQuantity: { definition: 'marketplacePriceTierMinimumQuantity' },
    priceTierUnitPrice: { definition: 'marketplacePriceTierUnitPrice' },
    unit: { definition: 'marketplaceListingUnit' },
    price: { definition: 'marketplaceListingPrice' },
    currency: { definition: 'marketplaceListingCurrency' },
  },
  searchableFields: ['title', 'resourceType', 'status'],
  sortableFields: ['title', 'price', 'createdAt', 'publishedAt'],
  defaultSort: 'createdAt:desc',
  capabilities: [
    ...[AuthorizationAction.READ, AuthorizationAction.CREATE, AuthorizationAction.UPDATE, AuthorizationAction.DELETE].map((action) =>
      marketplaceParticipantCapability(action, [AuthorizationScope.OWN, AuthorizationScope.PUBLIC, AuthorizationScope.GLOBAL]),
    ),
  ],
  permissions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
  scopes: ['OWN', 'PUBLIC', 'GLOBAL'],
  features: ['soft-delete', 'public-read'],
  softDelete: true,
};