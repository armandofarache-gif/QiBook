import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { generateOpaqueToken, hashToken } from '../crypto';
import { AuditAction, AuditLogService } from '../audit/audit-log.service';
import { AUTH_CONFIG_KEY, type AuthConfig } from '../auth.config';
import type { Device, Session } from '../persistence/entities';
import {
  DEVICE_REPOSITORY,
  SESSION_REPOSITORY,
  type DeviceRepository,
  type SessionRepository,
} from '../persistence/repositories';

export interface DeviceInfo {
  /** Stable client-supplied fingerprint (never PII). */
  fingerprint: string;
  label?: string;
  userAgent?: string;
  ip?: string;
}

export interface IssuedSession {
  token: string;
  session: Session;
  device: Device;
  isNewDevice: boolean;
}

/**
 * Issues and validates opaque, server-side sessions and tracks the devices they
 * belong to. Opaque tokens (hashed at rest) give us immediate revocation and
 * full session/device management, satisfying spec §5.4.
 */
@Injectable()
export class SessionService {
  private readonly config: AuthConfig;

  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(DEVICE_REPOSITORY) private readonly devices: DeviceRepository,
    private readonly audit: AuditLogService,
    configService: ConfigService,
  ) {
    this.config = configService.getOrThrow<AuthConfig>(AUTH_CONFIG_KEY);
  }

  async issue(
    userId: string,
    info: DeviceInfo,
    mfaSatisfied: boolean,
    correlationId?: string,
  ): Promise<IssuedSession> {
    const nowIso = new Date().toISOString();
    let device = await this.devices.findByFingerprint(userId, info.fingerprint);
    const isNewDevice = !device;
    if (!device) {
      device = await this.devices.create({
        id: randomUUID(),
        userId,
        fingerprint: info.fingerprint,
        label: info.label ?? 'Unknown device',
        userAgent: info.userAgent,
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
      });
    } else {
      device = await this.devices.update(device.id, { lastSeenAt: nowIso });
    }

    const token = generateOpaqueToken();
    const session = await this.sessions.create({
      id: randomUUID(),
      userId,
      deviceId: device.id,
      tokenHash: hashToken(token),
      createdAt: nowIso,
      lastSeenAt: nowIso,
      expiresAt: Date.now() + this.config.session.ttlSeconds * 1000,
      mfaSatisfied,
    });

    this.audit.record({
      action: AuditAction.SessionCreated,
      actorId: userId,
      entityType: 'session',
      entityId: session.id,
      correlationId,
      ip: info.ip,
      userAgent: info.userAgent,
      metadata: { newDevice: isNewDevice },
    });

    if (isNewDevice) {
      this.audit.record({
        action: AuditAction.NewDeviceLogin,
        actorId: userId,
        entityType: 'device',
        entityId: device.id,
        correlationId,
        ip: info.ip,
        userAgent: info.userAgent,
      });
    }

    return { token, session, device, isNewDevice };
  }

  /**
   * Validate an opaque bearer token. Returns the active session or `undefined`
   * for missing/expired/revoked tokens. Refreshes `lastSeenAt` on success.
   */
  async validate(token: string): Promise<Session | undefined> {
    if (!token) return undefined;
    const session = await this.sessions.findByTokenHash(hashToken(token));
    if (!session) return undefined;
    if (session.revokedAt) return undefined;
    if (session.expiresAt <= Date.now()) return undefined;
    return this.sessions.update(session.id, { lastSeenAt: new Date().toISOString() });
  }

  async listSessions(userId: string): Promise<Session[]> {
    const all = await this.sessions.listByUser(userId);
    return all.filter((s) => !s.revokedAt && s.expiresAt > Date.now());
  }

  async listDevices(userId: string): Promise<Device[]> {
    const all = await this.devices.listByUser(userId);
    return all.filter((d) => !d.revokedAt);
  }

  async revokeSession(userId: string, sessionId: string, correlationId?: string): Promise<void> {
    const session = await this.sessions.findById(sessionId);
    if (!session || session.revokedAt) throw new NotFoundException();
    if (session.userId !== userId) throw new ForbiddenException();
    await this.sessions.update(sessionId, { revokedAt: new Date().toISOString() });
    this.audit.record({
      action: AuditAction.SessionRevoked,
      actorId: userId,
      entityType: 'session',
      entityId: sessionId,
      correlationId,
    });
  }

  async revokeAll(
    userId: string,
    exceptSessionId?: string,
    correlationId?: string,
  ): Promise<number> {
    const count = await this.sessions.revokeAllForUser(
      userId,
      new Date().toISOString(),
      exceptSessionId,
    );
    this.audit.record({
      action: AuditAction.SessionsRevokedAll,
      actorId: userId,
      entityType: 'user',
      entityId: userId,
      correlationId,
      metadata: { revokedCount: count },
    });
    return count;
  }

  async revokeDevice(userId: string, deviceId: string, correlationId?: string): Promise<void> {
    const device = await this.devices.findById(deviceId);
    if (!device || device.revokedAt) throw new NotFoundException();
    if (device.userId !== userId) throw new ForbiddenException();
    const revokedAt = new Date().toISOString();
    await this.devices.update(deviceId, { revokedAt });
    // Revoke sessions bound to this device.
    const sessions = await this.sessions.listByUser(userId);
    await Promise.all(
      sessions
        .filter((s) => s.deviceId === deviceId && !s.revokedAt)
        .map((s) => this.sessions.update(s.id, { revokedAt })),
    );
    this.audit.record({
      action: AuditAction.DeviceRevoked,
      actorId: userId,
      entityType: 'device',
      entityId: deviceId,
      correlationId,
    });
  }
}
