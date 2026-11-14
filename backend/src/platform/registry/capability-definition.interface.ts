import { UserRole } from '@prisma/client';
import {
  AuthorizationAction,
  AuthorizationScope,
} from '../authorization/authorization.types';

export interface CapabilityDefinition {
  action: AuthorizationAction;
  scopes: AuthorizationScope[];
  /** Explicit role grants for this capability and scope. Missing entries remain ungranted. */
  roleGrants?: Partial<Record<AuthorizationScope, UserRole[]>>;
}
