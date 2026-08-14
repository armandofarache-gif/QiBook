import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@qibook/shared-types';
import type { ExecutionContext } from '@nestjs/common';
import type { AuthenticatedUser } from './authenticated-user.interface';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ROLES_KEY } from './roles.decorator';
import { RolesGuard } from './roles.guard';

/**
 * Build a minimal ExecutionContext whose handler/class metadata is resolved by
 * the provided Reflector, and whose request carries the given user.
 */
function createContext(user?: AuthenticatedUser): ExecutionContext {
  const request = { user };
  return {
    getHandler: () => ({}) as never,
    getClass: () => ({}) as never,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => ({}),
    }),
  } as unknown as ExecutionContext;
}

function guardWith(metadata: Record<string, unknown>): RolesGuard {
  const reflector = {
    getAllAndOverride: (key: string) => metadata[key],
  } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('allows public routes without a user', () => {
    const guard = guardWith({ [IS_PUBLIC_KEY]: true });
    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('allows routes with no role requirement', () => {
    const guard = guardWith({});
    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('rejects a protected route when no user is present', () => {
    const guard = guardWith({ [ROLES_KEY]: [Role.Admin] });
    expect(() => guard.canActivate(createContext())).toThrow(UnauthorizedException);
  });

  it('rejects a user lacking the required role', () => {
    const guard = guardWith({ [ROLES_KEY]: [Role.Admin] });
    const context = createContext({ id: 'u1', roles: [Role.Patient] });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('allows a user holding a required role', () => {
    const guard = guardWith({ [ROLES_KEY]: [Role.Admin, Role.Staff] });
    const context = createContext({ id: 'u1', roles: [Role.Admin] });
    expect(guard.canActivate(context)).toBe(true);
  });
});
