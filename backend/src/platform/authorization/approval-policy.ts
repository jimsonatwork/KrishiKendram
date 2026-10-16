import { UserRole } from '@prisma/client';

/**
 * Central approval policy inventory.
 *
 * Risk, activity purpose, and approver roles are defined here instead of
 * being repeated as role lists inside individual business services. New
 * governed actions should be added here and consumed by their owning module.
 */
export type ApprovalRisk = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type GovernedApprovalAction =
  | 'RESOURCE_TRANSFER_MANAGEMENT'
  | 'RESOURCE_TRANSFER_APPROVAL';

export interface GovernedApprovalPolicy {
  activity: string;
  purpose: string;
  risk: ApprovalRisk;
  allowedRoles: readonly UserRole[];
  requiresAudit: true;
  requiresReason: boolean;
  requiresDestinationAcceptance: boolean;
}

export const APPROVAL_POLICIES: Record<
  GovernedApprovalAction,
  GovernedApprovalPolicy
> = {
  RESOURCE_TRANSFER_MANAGEMENT: {
    activity: 'Resource ownership transfer administration',
    purpose: 'Create and review transfer requests within administrative scope.',
    risk: 'HIGH',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.STATE_ADMIN,
      UserRole.DISTRICT_ADMIN,
    ],
    requiresAudit: true,
    requiresReason: false,
    requiresDestinationAcceptance: true,
  },
  RESOURCE_TRANSFER_APPROVAL: {
    activity: 'Resource ownership transfer approval',
    purpose: 'Independently review and approve a pending ownership transfer.',
    risk: 'HIGH',
    allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN],
    requiresAudit: true,
    requiresReason: true,
    requiresDestinationAcceptance: true,
  },
};

export function isApprovalActionAllowed(
  action: GovernedApprovalAction,
  role: UserRole,
): boolean {
  return APPROVAL_POLICIES[action].allowedRoles.includes(role);
}
