import { Role } from '@qibook/shared-types';

/**
 * Shape of the authenticated principal attached to a request by the
 * authentication layer (implemented in Phase 2). Defined here so RBAC
 * scaffolding can be typed and tested now.
 */
export interface AuthenticatedUser {
  /** Stable user identifier. */
  id: string;
  /** Roles granted to the user. */
  roles: Role[];
}
