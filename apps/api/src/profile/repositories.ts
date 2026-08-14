import type { Consent } from './entities';

/**
 * Consent repository port + DI token. In-memory adapter backs tests; Prisma
 * adapter backs runtime. Bound centrally by PersistenceModule (ADR-0011).
 *
 * The log is append-only: {@link ConsentRepository.append} adds a row and the
 * current state is derived from the latest row per (user, type).
 */
export const CONSENT_REPOSITORY = Symbol('CONSENT_REPOSITORY');

export interface ConsentRepository {
  /** Append an immutable consent record. */
  append(consent: Consent): Promise<Consent>;
  /** Full history for a user, most recent first. */
  listByUser(userId: string): Promise<Consent[]>;
}
