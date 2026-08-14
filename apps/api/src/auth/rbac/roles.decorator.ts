import { SetMetadata } from '@nestjs/common';
import { Role } from '@qibook/shared-types';

/** Metadata key under which required roles are stored. */
export const ROLES_KEY = 'qibook:roles';

/**
 * Restrict a route (or controller) to the given roles. Authorization is always
 * enforced server-side by {@link RolesGuard}; this decorator only declares the
 * requirement.
 *
 * @example
 * ```ts
 * @Roles(Role.Admin)
 * @Get('appointments')
 * listAll() { ... }
 * ```
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
