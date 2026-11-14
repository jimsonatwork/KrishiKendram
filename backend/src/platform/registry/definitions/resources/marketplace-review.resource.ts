import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { ResourceDefinition } from '../../resource-definition.interface';
import { marketplaceParticipantCapability } from '../marketplace-role-grants';

export const marketplaceReviewResource: ResourceDefinition = {
  name: 'marketplaceReview',
  module: 'marketplace',
  model: 'MarketplaceReview',
  ownerField: 'reviewerId',
  fields: {
    rating: { definition: 'marketplaceReviewRating' },
    comment: { definition: 'marketplaceReviewComment' },
    status: { definition: 'marketplaceReviewStatus' },
    sellerResponse: { definition: 'marketplaceReviewSellerResponse' },
  },
  searchableFields: ['status', 'rating'],
  sortableFields: ['createdAt', 'updatedAt', 'rating', 'status'],
  defaultSort: 'createdAt:desc',
  capabilities: [
    marketplaceParticipantCapability(AuthorizationAction.READ, [AuthorizationScope.OWN, AuthorizationScope.GLOBAL]),
    marketplaceParticipantCapability(AuthorizationAction.CREATE, [AuthorizationScope.OWN]),
    marketplaceParticipantCapability(AuthorizationAction.UPDATE, [AuthorizationScope.OWN, AuthorizationScope.GLOBAL]),
  ],
  permissions: ['READ', 'CREATE', 'UPDATE'],
  scopes: ['OWN', 'GLOBAL'],
  features: ['verified-transaction-reviews', 'moderation', 'seller-response', 'audit-history'],
  softDelete: false,
};
