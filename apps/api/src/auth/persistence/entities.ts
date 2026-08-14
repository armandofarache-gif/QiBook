import { Role } from '@qibook/shared-types';

/**
 * Domain entities for the authentication layer. These are plain data shapes,
 * intentionally independent of any ORM. Phase 3 introduces the database schema
 * and maps these shapes to persisted rows.
 */

export type AccountStatus = 'active' | 'pending_profile' | 'disabled';

export interface User {
  id: string;
  /** Mobile phone in E.164 format; the patient's login identifier. */
  phone: string;
  /** Email, required for admins (login identifier), optional for patients. */
  email?: string;
  firstName?: string;
  lastName?: string;
  language: string;
  roles: Role[];
  status: AccountStatus;
  createdAt: string;
  lastLoginAt?: string;
  /** Set when the patient requests account deletion (spec §21). */
  deletionRequestedAt?: string;
  /** Set when eligible data has been deleted/anonymized. */
  deletedAt?: string;
}

export interface OtpChallenge {
  id: string;
  phone: string;
  /** SHA-256 hash of `${id}:${code}` — the raw code is never stored. */
  codeHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  consumedAt?: number;
  createdAt: number;
}

export interface AdminCredential {
  userId: string;
  passwordHash: string;
  /** base32 TOTP secret; present once MFA is enrolled. */
  mfaSecret?: string;
  mfaEnabledAt?: string;
  failedAttempts: number;
  lockedUntil?: number;
}

export interface Device {
  id: string;
  userId: string;
  /** Stable fingerprint supplied/derived per client (never PII). */
  fingerprint: string;
  label: string;
  userAgent?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  revokedAt?: string;
}

export interface Session {
  id: string;
  userId: string;
  deviceId: string;
  /** SHA-256 hash of the opaque session token. */
  tokenHash: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: number;
  revokedAt?: string;
  /** True only once MFA (for admins) has been satisfied for this session. */
  mfaSatisfied: boolean;
}
