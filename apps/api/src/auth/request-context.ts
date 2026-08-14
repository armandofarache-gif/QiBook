import type { Request } from 'express';
import type { RequestContext } from './otp/otp.service';

/** Extract non-sensitive request metadata for auditing/session issuance. */
export function buildRequestContext(req: Request): RequestContext {
  const correlationId = req.header('x-correlation-id') ?? undefined;
  return {
    ip: req.ip,
    userAgent: req.header('user-agent') ?? undefined,
    correlationId,
  };
}
