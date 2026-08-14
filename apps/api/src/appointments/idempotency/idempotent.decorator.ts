import { SetMetadata } from '@nestjs/common';

/** Marks a route handler as idempotent, enabling the idempotency interceptor. */
export const IDEMPOTENT_KEY = 'qibook:idempotent';
export const Idempotent = (): MethodDecorator => SetMetadata(IDEMPOTENT_KEY, true);
