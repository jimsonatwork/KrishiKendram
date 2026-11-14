import { UserRole } from '@prisma/client';
import { AuthorizationAction, AuthorizationScope } from '../../authorization/authorization.types';
import { CapabilityDefinition } from '../capability-definition.interface';

export const MARKETPLACE_PARTICIPANT_ROLES: UserRole[] = Object.values(UserRole);
export const MARKETPLACE_ADMIN_ROLES: UserRole[] = [UserRole.ADMIN, UserRole.SUPER_ADMIN];

/**
 * Marketplace is a cross-sector marketplace: account role does not make a
 * person a Farmer. OWN actions are available to every registered account
 * role; GLOBAL moderation/control remains Admin and Super Admin only.
 * PUBLIC scopes are intentionally not converted into authenticated grants.
 */
export function marketplaceParticipantCapability(
  action: AuthorizationAction,
  scopes: AuthorizationScope[],
): CapabilityDefinition {
  const roleGrants: Partial<Record<AuthorizationScope, UserRole[]>> = {};
  if (scopes.includes(AuthorizationScope.OWN)) {
    roleGrants[AuthorizationScope.OWN] = MARKETPLACE_PARTICIPANT_ROLES;
  }
  if (scopes.includes(AuthorizationScope.GLOBAL)) {
    roleGrants[AuthorizationScope.GLOBAL] = MARKETPLACE_ADMIN_ROLES;
  }
  return { action, scopes, roleGrants };
}
