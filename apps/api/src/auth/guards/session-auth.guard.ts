import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Session } from '../persistence/entities';
import { USER_REPOSITORY, type UserRepository } from '../persistence/repositories';
import { IS_PUBLIC_KEY, type AuthenticatedUser } from '../rbac';
import { SessionService } from '../sessions/session.service';

/** Request augmented with the authenticated principal and its session. */
export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
  authSession?: Session;
};

/**
 * Global authentication guard. Runs before {@link RolesGuard}: it validates the
 * opaque bearer token, loads the principal, and attaches `req.user` /
 * `req.authSession`. Public routes are skipped. Pending-MFA challenge tokens are
 * NOT sessions, so they can never authenticate a normal request here.
 */
@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearer(request);
    if (!token) throw new UnauthorizedException();

    const session = await this.sessions.validate(token);
    if (!session) throw new UnauthorizedException();

    const user = await this.users.findById(session.userId);
    if (!user || user.status === 'disabled') throw new UnauthorizedException();

    request.user = { id: user.id, roles: user.roles };
    request.authSession = session;
    return true;
  }

  private extractBearer(request: Request): string | undefined {
    const header = request.header('authorization');
    if (!header) return undefined;
    const [scheme, value] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !value) return undefined;
    return value.trim();
  }
}
