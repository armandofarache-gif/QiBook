import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, AuditLogService } from '../auth/audit/audit-log.service';
import type { RequestContext } from '../auth/otp/otp.service';
import { OtpService } from '../auth/otp/otp.service';
import { USER_REPOSITORY, type UserRepository } from '../auth/persistence/repositories';
import { DEVICE_REPOSITORY, type DeviceRepository } from '../auth/persistence/repositories';
import { SESSION_REPOSITORY, type SessionRepository } from '../auth/persistence/repositories';
import type { User } from '../auth/persistence/entities';
import { APPOINTMENT_REPOSITORY, type AppointmentRepository } from '../appointments/repositories';
import { ConsentService } from '../profile/consent.service';

/** Human-readable projection of everything held about a patient (spec §21). */
export interface DataExport {
  exportedAt: string;
  profile: {
    id: string;
    phone: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    language: string;
    status: string;
    createdAt: string;
    lastLoginAt?: string;
  };
  consents: {
    current: Awaited<ReturnType<ConsentService['getCurrent']>>;
    history: Awaited<ReturnType<ConsentService['history']>>;
  };
  appointments: Array<{
    id: string;
    practitionerId: string;
    treatmentTypeId: string;
    locationId?: string;
    startAt: string;
    endAt: string;
    status: string;
    source: string;
    createdAt: string;
    cancelledAt?: string;
  }>;
  devices: Array<{
    id: string;
    label: string;
    userAgent?: string;
    firstSeenAt: string;
    lastSeenAt: string;
    revokedAt?: string;
  }>;
  sessions: Array<{
    id: string;
    deviceId: string;
    createdAt: string;
    lastSeenAt: string;
    expiresAt: string;
    revokedAt?: string;
  }>;
}

/** What an account deletion will affect, shown to the patient before confirming. */
export interface DeletionScope {
  anonymized: string[];
  retained: string[];
  irreversible: true;
}

export interface DeletionResult {
  status: 'deleted';
  deletedAt: string;
  scope: DeletionScope;
}

/**
 * Data-subject rights (spec §21, PRIVACY.md): export and account deletion. Both
 * are gated by a step-up reauthentication (a fresh one-time code) and recorded
 * in the audit log. Deletion anonymizes identity while retaining records the
 * clinic must keep for legal/accounting/dispute reasons.
 */
@Injectable()
export class DataRightsService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(DEVICE_REPOSITORY) private readonly devices: DeviceRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(APPOINTMENT_REPOSITORY) private readonly appointments: AppointmentRepository,
    private readonly consents: ConsentService,
    private readonly otp: OtpService,
    private readonly audit: AuditLogService,
  ) {}

  /** Assemble a human-readable export of the patient's data after reauth. */
  async exportData(userId: string, code: string, ctx: RequestContext): Promise<DataExport> {
    const user = await this.requireActiveUser(userId);
    await this.otp.reauthenticate(user.phone, code, ctx);

    const [current, history, appointments, devices, sessions] = await Promise.all([
      this.consents.getCurrent(userId),
      this.consents.history(userId),
      this.appointments.list({ patientId: userId }),
      this.devices.listByUser(userId),
      this.sessions.listByUser(userId),
    ]);

    this.audit.record({
      action: AuditAction.DataExported,
      actorId: userId,
      entityType: 'user',
      entityId: userId,
      correlationId: ctx.correlationId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });

    return {
      exportedAt: new Date().toISOString(),
      profile: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        language: user.language,
        status: user.status,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
      },
      consents: { current, history },
      appointments: appointments.map((a) => ({
        id: a.id,
        practitionerId: a.practitionerId,
        treatmentTypeId: a.treatmentTypeId,
        locationId: a.locationId,
        startAt: a.startAt,
        endAt: a.endAt,
        status: a.status,
        source: a.source,
        createdAt: a.createdAt,
        cancelledAt: a.cancelledAt,
      })),
      devices: devices.map((d) => ({
        id: d.id,
        label: d.label,
        userAgent: d.userAgent,
        firstSeenAt: d.firstSeenAt,
        lastSeenAt: d.lastSeenAt,
        revokedAt: d.revokedAt,
      })),
      // Token hashes are intentionally omitted.
      sessions: sessions.map((s) => ({
        id: s.id,
        deviceId: s.deviceId,
        createdAt: s.createdAt,
        lastSeenAt: s.lastSeenAt,
        expiresAt: new Date(s.expiresAt).toISOString(),
        revokedAt: s.revokedAt,
      })),
    };
  }

  /** Explain what deletion will do, without side effects. */
  previewDeletion(): DeletionScope {
    return this.deletionScope();
  }

  /** Reauthenticate, then anonymize identity and revoke access. */
  async confirmDeletion(
    userId: string,
    code: string,
    ctx: RequestContext,
  ): Promise<DeletionResult> {
    const user = await this.requireActiveUser(userId);
    await this.otp.reauthenticate(user.phone, code, ctx);

    const now = new Date().toISOString();
    this.audit.record({
      action: AuditAction.AccountDeletionRequested,
      actorId: userId,
      entityType: 'user',
      entityId: userId,
      correlationId: ctx.correlationId,
      ip: ctx.ip,
    });

    // Anonymize identity/contact fields; free the phone for future re-registration.
    await this.users.update(userId, {
      firstName: undefined,
      lastName: undefined,
      email: undefined,
      phone: '',
      status: 'disabled',
      deletionRequestedAt: now,
      deletedAt: now,
    });
    await this.sessions.revokeAllForUser(userId, now);

    this.audit.record({
      action: AuditAction.AccountDeleted,
      actorId: userId,
      entityType: 'user',
      entityId: userId,
      correlationId: ctx.correlationId,
      ip: ctx.ip,
    });

    return { status: 'deleted', deletedAt: now, scope: this.deletionScope() };
  }

  private deletionScope(): DeletionScope {
    return {
      anonymized: ['name', 'email', 'phone', 'account access (sessions revoked)'],
      retained: [
        'appointment records (accounting and dispute resolution)',
        'consent history (legal record of consent and withdrawal)',
        'minimized audit metadata',
      ],
      irreversible: true,
    };
  }

  private async requireActiveUser(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    if (user.deletedAt) throw new ConflictException('Account is already deleted');
    return user;
  }
}
