/**
 * Patient profile & consent domain entities (Phase 5).
 *
 * Profile data itself lives on the {@link import('../auth/persistence/entities').User}
 * record (identity + contact + language). Consents are stored as an immutable
 * append-only log: the current state for a (user, type) pair is the most recent
 * record, and a withdrawal is a new `withdrawn` row rather than a mutation.
 */

export const CONSENT_TYPES = [
  'terms',
  'privacy_policy',
  'whatsapp_service',
  'push',
  'service_email',
  'marketing',
] as const;

export type ConsentType = (typeof CONSENT_TYPES)[number];

export type ConsentStatus = 'granted' | 'withdrawn';

export interface Consent {
  id: string;
  userId: string;
  type: ConsentType;
  status: ConsentStatus;
  /** Version identifier of the document the patient agreed to, when applicable. */
  documentVersion?: string;
  /** Where the consent action originated (e.g. `patient_app`, `admin`). */
  source: string;
  /** Request IP captured for lawful audit, when available. */
  ip?: string;
  /** Request user agent captured for lawful audit, when available. */
  userAgent?: string;
  createdAt: string;
}
