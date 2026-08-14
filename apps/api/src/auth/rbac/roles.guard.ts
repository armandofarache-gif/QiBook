import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@qibook/shared-types';
import type { Request } from 'express';
import type { AuthenticatedUser } from './authenticated-user.interface';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ROLES_KEY } from './roles.decorator';

/**
 * Enforces role-based access control on routes annotated with {@link Roles}.
 *
 * Behavior:
 * - Routes marked {@link Public} are always allowed.
 * - Routes with no role requirement are allowed by this guard; authentication
 *   for such routes is enforced by the auth layer (Phase 2).
 * - Routes with role requirements demand an authenticated user that holds at
 *   least one of the required roles, otherwise `401`/`403` is returned.
 *
 * Authorization is never delegated to the client.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;

    if (!user) {
      // No authenticated principal on a protected route.
      throw new UnauthorizedException();
    }

    const hasRole = user.roles?.some((role) => requiredRoles.includes(role));
    if (!hasRole) {
      throw new ForbiddenException();
    }

    return true;
  }
}
