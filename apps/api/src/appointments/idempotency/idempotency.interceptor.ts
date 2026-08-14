import {
  CallHandler,
  ConflictException,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash, randomUUID } from 'node:crypto';
import { Observable, from, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import type { AuthenticatedRequest } from '../../auth/guards/session-auth.guard';
import { IDEMPOTENCY_KEY_REPOSITORY, type IdempotencyKeyRepository } from '../repositories';
import { IDEMPOTENT_KEY } from './idempotent.decorator';

/** Time-to-live for stored idempotency records. */
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Ensures at-most-once processing of mutating requests carrying an
 * `Idempotency-Key` header (spec §27). Replays the stored response for a
 * repeated (key, user, method, path) and rejects a reused key with a different
 * payload.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    @Inject(IDEMPOTENCY_KEY_REPOSITORY)
    private readonly store: IdempotencyKeyRepository,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const idempotent = this.reflector.getAllAndOverride<boolean>(IDEMPOTENT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!idempotent) return next.handle();

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const key = request.header('idempotency-key');
    if (!key) return next.handle();

    const userId = request.user?.id;
    if (!userId) return next.handle();

    const method = request.method;
    const path = request.path;
    const requestHash = createHash('sha256')
      .update(JSON.stringify(request.body ?? {}))
      .digest('hex');

    const existing = await this.store.find({ key, userId, method, path });
    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new ConflictException('Idempotency-Key was reused with a different request body');
      }
      const response = context.switchToHttp().getResponse();
      response.status(existing.statusCode);
      return of(existing.responseBody);
    }

    return next.handle().pipe(
      switchMap((body) => {
        const response = context.switchToHttp().getResponse();
        const statusCode: number = response.statusCode ?? 200;
        const record = this.store.create({
          id: randomUUID(),
          key,
          userId,
          method,
          path,
          requestHash,
          statusCode,
          responseBody: body ?? null,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS).toISOString(),
        });
        return from(record).pipe(switchMap(() => of(body)));
      }),
    );
  }
}
