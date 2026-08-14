import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { Role } from '@qibook/shared-types';
import { generateNumericCode, hashToken, maskPhone, safeEqualHex } from '../crypto';
import { AuditAction, AuditLogService } from '../audit/audit-log.service';
import { AUTH_CONFIG_KEY, type AuthConfig } from '../auth.config';
import { normalizeIsraeliPhone } from '../phone';
import {
  OTP_CHALLENGE_REPOSITORY,
  USER_REPOSITORY,
  type OtpChallengeRepository,
  type UserRepository,
} from '../persistence/repositories';
import { RATE_LIMITER, type RateLimiter } from '../rate-limit/rate-limiter';
import { SessionService } from '../sessions/session.service';
import { toUserView, type UserView } from '../user-view';
import { OTP_SENDER, type OtpSender } from './otp-sender';
import type { RequestOtpDto } from './dto/request-otp.dto';
import type { VerifyOtpDto } from './dto/verify-otp.dto';

export interface RequestContext {
  ip?: string;
  userAgent?: string;
  correlationId?: string;
}

export interface OtpRequestResult {
  status: 'sent';
  expiresInSeconds: number;
}

export interface OtpVerifyResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: number;
  isNewDevice: boolean;
  user: UserView;
}

/**
 * Patient authentication via phone + one-time code (spec §5.3). Designed to
 * resist enumeration (uniform responses), brute force (attempt cap + rate
 * limiting), and replay (single-use, hashed codes).
 */
@Injectable()
export class OtpService {
  private readonly config: AuthConfig;
  // Uniform failure — never distinguishes "no code", "expired", "wrong", etc.
  private static readonly INVALID = 'Invalid or expired code';

  constructor(
    @Inject(OTP_CHALLENGE_REPOSITORY) private readonly challenges: OtpChallengeRepository,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(OTP_SENDER) private readonly sender: OtpSender,
    private readonly sessions: SessionService,
    private readonly audit: AuditLogService,
    configService: ConfigService,
  ) {
    this.config = configService.getOrThrow<AuthConfig>(AUTH_CONFIG_KEY);
  }

  async request(dto: RequestOtpDto, ctx: RequestContext): Promise<OtpRequestResult> {
    const phone = normalizeIsraeliPhone(dto.phone);
    const { otp } = this.config;

    const decision = await this.rateLimiter.consume(
      `otp:request:${phone}`,
      otp.requestMax,
      otp.requestWindowSeconds * 1000,
    );
    if (!decision.allowed) {
      this.audit.record({
        action: AuditAction.OtpRateLimited,
        entityType: 'phone',
        correlationId: ctx.correlationId,
        ip: ctx.ip,
        metadata: { phone: maskPhone(phone), stage: 'request' },
      });
      throw new HttpException(
        'Too many requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const id = randomUUID();
    const code = generateNumericCode(otp.length);
    const now = Date.now();
    await this.challenges.create({
      id,
      phone,
      codeHash: hashToken(`${id}:${code}`),
      expiresAt: now + otp.ttlSeconds * 1000,
      attempts: 0,
      maxAttempts: otp.maxAttempts,
      createdAt: now,
    });

    // The code leaves the system only via the sender; it is never logged/audited.
    await this.sender.send(phone, code);

    this.audit.record({
      action: AuditAction.OtpRequested,
      entityType: 'phone',
      correlationId: ctx.correlationId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { phone: maskPhone(phone) },
    });

    return { status: 'sent', expiresInSeconds: otp.ttlSeconds };
  }

  async verify(dto: VerifyOtpDto, ctx: RequestContext): Promise<OtpVerifyResult> {
    const phone = normalizeIsraeliPhone(dto.phone);
    const { otp } = this.config;

    const decision = await this.rateLimiter.consume(
      `otp:verify:${phone}`,
      otp.maxAttempts * otp.requestMax,
      otp.requestWindowSeconds * 1000,
    );
    if (!decision.allowed) {
      this.audit.record({
        action: AuditAction.OtpRateLimited,
        entityType: 'phone',
        correlationId: ctx.correlationId,
        ip: ctx.ip,
        metadata: { phone: maskPhone(phone), stage: 'verify' },
      });
      throw new HttpException(
        'Too many attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const now = Date.now();
    const challenge = await this.challenges.findActiveByPhone(phone, now);
    if (!challenge || challenge.attempts >= challenge.maxAttempts) {
      this.recordFailure(phone, ctx);
      throw new UnauthorizedException(OtpService.INVALID);
    }

    const candidate = hashToken(`${challenge.id}:${dto.code}`);
    if (!safeEqualHex(candidate, challenge.codeHash)) {
      await this.challenges.update(challenge.id, { attempts: challenge.attempts + 1 });
      this.recordFailure(phone, ctx);
      throw new UnauthorizedException(OtpService.INVALID);
    }

    // Single-use: consume immediately to prevent replay.
    await this.challenges.update(challenge.id, { consumedAt: now });
    await this.rateLimiter.reset(`otp:verify:${phone}`);

    const user = await this.findOrCreatePatient(phone);
    await this.users.update(user.id, { lastLoginAt: new Date().toISOString() });

    const issued = await this.sessions.issue(
      user.id,
      {
        fingerprint: dto.deviceFingerprint ?? `otp:${phone}`,
        label: dto.deviceLabel,
        userAgent: ctx.userAgent,
        ip: ctx.ip,
      },
      // Patients have no MFA step; the session is fully authenticated.
      true,
      ctx.correlationId,
    );

    this.audit.record({
      action: AuditAction.OtpVerifySucceeded,
      actorId: user.id,
      entityType: 'user',
      entityId: user.id,
      correlationId: ctx.correlationId,
      ip: ctx.ip,
      metadata: { phone: maskPhone(phone) },
    });

    return {
      accessToken: issued.token,
      tokenType: 'Bearer',
      expiresAt: issued.session.expiresAt,
      isNewDevice: issued.isNewDevice,
      user: toUserView(user),
    };
  }

  private recordFailure(phone: string, ctx: RequestContext): void {
    this.audit.record({
      action: AuditAction.OtpVerifyFailed,
      entityType: 'phone',
      correlationId: ctx.correlationId,
      ip: ctx.ip,
      metadata: { phone: maskPhone(phone) },
    });
  }

  /**
   * Verify a one-time code as a step-up reauthentication WITHOUT issuing a new
   * session. Used to gate sensitive self-service actions such as data export and
   * account deletion (spec §21). Throws {@link UnauthorizedException} on any
   * failure, applying the same brute-force protections as {@link verify}.
   */
  async reauthenticate(phone: string, code: string, ctx: RequestContext): Promise<void> {
    const normalized = normalizeIsraeliPhone(phone);
    const { otp } = this.config;

    const decision = await this.rateLimiter.consume(
      `otp:verify:${normalized}`,
      otp.maxAttempts * otp.requestMax,
      otp.requestWindowSeconds * 1000,
    );
    if (!decision.allowed) {
      throw new HttpException(
        'Too many attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const now = Date.now();
    const challenge = await this.challenges.findActiveByPhone(normalized, now);
    if (!challenge || challenge.attempts >= challenge.maxAttempts) {
      this.recordFailure(normalized, ctx);
      throw new UnauthorizedException(OtpService.INVALID);
    }

    const candidate = hashToken(`${challenge.id}:${code}`);
    if (!safeEqualHex(candidate, challenge.codeHash)) {
      await this.challenges.update(challenge.id, { attempts: challenge.attempts + 1 });
      this.recordFailure(normalized, ctx);
      throw new UnauthorizedException(OtpService.INVALID);
    }

    // Single-use: consume immediately to prevent replay.
    await this.challenges.update(challenge.id, { consumedAt: now });
    await this.rateLimiter.reset(`otp:verify:${normalized}`);
  }

  private async findOrCreatePatient(phone: string) {
    const existing = await this.users.findByPhone(phone);
    if (existing) return existing;
    // Minimal account; full profile + consents are captured in Phase 5.
    return this.users.create({
      id: randomUUID(),
      phone,
      language: 'he',
      roles: [Role.Patient],
      status: 'pending_profile',
      createdAt: new Date().toISOString(),
    });
  }
}
