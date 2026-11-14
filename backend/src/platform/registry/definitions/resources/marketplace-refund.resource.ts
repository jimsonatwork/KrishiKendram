import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { ResourceDefinition } from '../../resource-definition.interface';
import { marketplaceParticipantCapability } from '../marketplace-role-grants';

export const marketplaceRefundResource: ResourceDefinition = {
  name: 'marketplaceRefund',
  module: 'marketplace',
  model: 'MarketplaceRefund',
  ownerField: 'createdById',
  fields: {
    amount: { definition: 'marketplaceRefundAmount' },
    reason: { definition: 'marketplaceRefundReason' },
    status: { definition: 'marketplaceRefundStatus' },
  },
  searchableFields: ['status', 'orderId'],
  sortableFields: ['createdAt', 'updatedAt', 'status'],
  defaultSort: 'createdAt:desc',
  capabilities: [
    marketplaceParticipantCapability(AuthorizationAction.READ, [AuthorizationScope.OWN, AuthorizationScope.GLOBAL]),
    marketplaceParticipantCapability(AuthorizationAction.CREATE, [AuthorizationScope.OWN, AuthorizationScope.GLOBAL]),
    marketplaceParticipantCapability(AuthorizationAction.UPDATE, [AuthorizationScope.OWN, AuthorizationScope.GLOBAL]),
  ],
  permissions: ['READ', 'CREATE', 'UPDATE'],
  scopes: ['OWN', 'GLOBAL'],
  features: ['sandbox-refunds', 'idempotency', 'audit-history'],
  softDelete: false,
};
