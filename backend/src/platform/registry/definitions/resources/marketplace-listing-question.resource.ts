import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { ResourceDefinition } from '../../resource-definition.interface';
import { marketplaceParticipantCapability } from '../marketplace-role-grants';

export const marketplaceListingQuestionResource: ResourceDefinition = {
  name: 'marketplaceListingQuestion', module: 'marketplace', model: 'MarketplaceListingQuestion', ownerField: 'askerId',
  fields: {
    question: { definition: 'marketplaceListingQuestionText' },
    answer: { definition: 'marketplaceListingAnswerText' },
    questionType: { definition: 'marketplaceListingQuestionType' },
    visibility: { definition: 'marketplaceListingQuestionVisibility' },
    status: { definition: 'marketplaceListingQuestionStatus' },
    listingId: { definition: 'marketplaceResourceId' },
  },
  searchableFields: ['question', 'answer', 'listingId'], sortableFields: ['createdAt', 'answeredAt'], defaultSort: 'createdAt:desc',
  capabilities: [
    marketplaceParticipantCapability(AuthorizationAction.READ, [AuthorizationScope.OWN, AuthorizationScope.PUBLIC]),
    marketplaceParticipantCapability(AuthorizationAction.CREATE, [AuthorizationScope.OWN]),
    marketplaceParticipantCapability(AuthorizationAction.UPDATE, [AuthorizationScope.OWN]),
  ],
  permissions: ['READ', 'CREATE', 'UPDATE'], scopes: ['OWN', 'PUBLIC'], features: ['participant-private', 'audit-history', 'listing-owner-answer'],
};
