import type { AdminCredential, Device, OtpChallenge, Session, User } from './entities';
import type { Role } from '@qibook/shared-types';

/**
 * Repository ports (interfaces) + DI tokens. In-memory adapters implement these
 * now; Phase 3 provides database-backed adapters without changing callers.
 */

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
export const OTP_CHALLENGE_REPOSITORY = Symbol('OTP_CHALLENGE_REPOSITORY');
export const ADMIN_CREDENTIAL_REPOSITORY = Symbol('ADMIN_CREDENTIAL_REPOSITORY');
export const DEVICE_REPOSITORY = Symbol('DEVICE_REPOSITORY');
export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');

export interface UserRepository {
  findById(id: string): Promise<User | undefined>;
  findByPhone(phone: string): Promise<User | undefined>;
  findByEmail(email: string): Promise<User | undefined>;
  /** All non-deleted users holding the given role. */
  listByRole(role: Role): Promise<User[]>;
  create(user: User): Promise<User>;
  update(id: string, patch: Partial<User>): Promise<User>;
}

export interface OtpChallengeRepository {
  create(challenge: OtpChallenge): Promise<OtpChallenge>;
  /** Latest non-consumed, non-expired challenge for a phone. */
  findActiveByPhone(phone: string, now: number): Promise<OtpChallenge | undefined>;
  update(id: string, patch: Partial<OtpChallenge>): Promise<OtpChallenge>;
}

export interface AdminCredentialRepository {
  findByUserId(userId: string): Promise<AdminCredential | undefined>;
  upsert(credential: AdminCredential): Promise<AdminCredential>;
  update(userId: string, patch: Partial<AdminCredential>): Promise<AdminCredential>;
}

export interface DeviceRepository {
  findByFingerprint(userId: string, fingerprint: string): Promise<Device | undefined>;
  findById(id: string): Promise<Device | undefined>;
  listByUser(userId: string): Promise<Device[]>;
  create(device: Device): Promise<Device>;
  update(id: string, patch: Partial<Device>): Promise<Device>;
}

export interface SessionRepository {
  create(session: Session): Promise<Session>;
  findByTokenHash(tokenHash: string): Promise<Session | undefined>;
  findById(id: string): Promise<Session | undefined>;
  listByUser(userId: string): Promise<Session[]>;
  update(id: string, patch: Partial<Session>): Promise<Session>;
  revokeAllForUser(userId: string, revokedAt: string, exceptSessionId?: string): Promise<number>;
}
