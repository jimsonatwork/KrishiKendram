import { UserRole } from '@prisma/client';
import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { ResourceDefinition } from '../../resource-definition.interface';
export const userPrivacyConsentEventResource: ResourceDefinition = {
  name: 'userPrivacyConsentEvent', module: 'platform', model: 'UserPrivacyConsentEvent',
  fields: { purpose: { definition: 'privacyConsentPurpose' }, decision: { definition: 'privacyConsentDecision' }, policyVersion: { definition: 'privacyConsentPolicyVersion' }, source: { definition: 'privacyConsentSource' }, note: { definition: 'privacyConsentNote' }, actorId: { definition: 'privacyConsentActorId' }, userId: { definition: 'privacyConsentUserId' } },
  ownerField: 'userId', searchableFields: ['purpose', 'decision'], sortableFields: ['createdAt'], defaultSort: 'createdAt:desc',
  capabilities: [
    { action: AuthorizationAction.READ, scopes: [AuthorizationScope.OWN], roleGrants: { [AuthorizationScope.OWN]: Object.values(UserRole) } },
    { action: AuthorizationAction.CREATE, scopes: [AuthorizationScope.OWN], roleGrants: { [AuthorizationScope.OWN]: Object.values(UserRole) } },
  ],
  permissions: ['READ', 'CREATE'], scopes: ['OWN'], softDelete: false,
};
