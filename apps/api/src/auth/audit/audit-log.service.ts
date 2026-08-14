import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/**
 * Canonical audit actions recorded by the auth layer. Extended in later phases.
 */
export enum AuditAction {
  OtpRequested = 'otp.requested',
  OtpVerifySucceeded = 'otp.verify.succeeded',
  OtpVerifyFailed = 'otp.verify.failed',
  OtpRateLimited = 'otp.rate_limited',
  AdminLoginSucceeded = 'admin.login.succeeded',
  AdminLoginFailed = 'admin.login.failed',
  AdminLoginLocked = 'admin.login.locked',
  AdminMfaSucceeded = 'admin.mfa.succeeded',
  AdminMfaFailed = 'admin.mfa.failed',
  AdminMfaEnrolled = 'admin.mfa.enrolled',
  NewDeviceLogin = 'auth.new_device',
  SessionCreated = 'session.created',
  SessionRevoked = 'session.revoked',
  SessionsRevokedAll = 'session.revoked_all',
  DeviceRevoked = 'device.revoked',
  DataExported = 'data.exported',
  AccountDeletionRequested = 'account.deletion.requested',
  AccountDeleted = 'account.deleted',
  WaitingListJoined = 'waiting_list.joined',
  WaitingListLeft = 'waiting_list.left',
  WaitingListOfferCreated = 'waiting_list.offer.created',
  WaitingListOfferAccepted = 'waiting_list.offer.accepted',
  WaitingListOfferDeclined = 'waiting_list.offer.declined',
  WaitingListOfferExpired = 'waiting_list.offer.expired',
  LegalDocumentCreated = 'legal.document.created',
  LegalDocumentPublished = 'legal.document.published',
  LegalDocumentArchived = 'legal.document.archived',
}

export interface AuditEvent {
  /** The action performed. */
  action: AuditAction;
  /** Acting principal's user id, when known. */
  actorId?: string;
  /** Target entity type, e.g. `user`, `session`, `device`. */
  entityType?: string;
  /** Target entity id, when applicable. */
  entityId?: string;
  /** Request correlation id for tracing. */
  correlationId?: string;
  /** Source IP, when available and lawful to record. */
  ip?: string;
  /** User agent string, when available. */
  userAgent?: string;
  /** Minimized, non-sensitive metadata. Must never contain OTPs/tokens/secrets. */
  metadata?: Record<string, string | number | boolean>;
}

export interface AuditRecord extends AuditEvent {
  id: string;
  timestamp: string;
}

/**
 * Append-only audit log. The current implementation stores records in memory;
 * Phase 3 persists them to an append-only table. Callers must pass already
 * minimized/masked data — this service does not attempt to strip secrets.
 */
@Injectable()
export class AuditLogService {
  private readonly records: AuditRecord[] = [];

  record(event: AuditEvent): AuditRecord {
    const entry: AuditRecord = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      ...event,
    };
    this.records.push(entry);
    return entry;
  }

  /** Read-only view, primarily for tests and (later) admin audit views. */
  list(): readonly AuditRecord[] {
    return this.records;
  }
}
