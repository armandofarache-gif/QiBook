import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '@qibook/shared-types';
import {
  generateOpaqueToken,
  generateTotpSecret,
  hashToken,
  totpKeyUri,
  verifyTotp,
} from '../crypto';
import { hashPassword, verifyPassword } from '../crypto/password-hasher';
import { AuditAction, AuditLogService } from '../audit/audit-log.service';
import { AUTH_CONFIG_KEY, type AuthConfig } from '../auth.config';
import {
  ADMIN_CREDENTIAL_REPOSITORY,
  USER_REPOSITORY,
  type AdminCredentialRepository,
  type UserRepository,
} from '../persistence/repositories';
import { RATE_LIMITER, type RateLimiter } from '../rate-limit/rate-limiter';
import { SessionService, type DeviceInfo } from '../sessions/session.service';
import { toUserView, type UserView } from '../user-view';
import type { RequestContext } from '../otp/otp.service';

/**
 * A stable, well-formed scrypt hash used to equalize password-verification
 * timing when the account/credential does not exist, mitigating user
 * enumeration via response timing. The value never matches a real password.
 */
const DUMMY_PASSWORD = generateOpaqueToken();

export interface MfaChallengeResult {
  mfaRequired: true;
  /** False on a first login before the admin has enrolled an authenticator. */
  mfaEnrolled: boolean;
  challengeToken: string;
  expiresInSeconds: number;
}

export interface MfaEnrollResult {
  secret: string;
  otpauthUri: string;
}

export interface AdminSessionResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: number;
  isNewDevice: boolean;
  user: UserView;
}

interface PendingChallenge {
  userId: string;
  device: DeviceInfo;
  expiresAt: number;
}

/**
 * Admin authentication (spec §5.4): password + mandatory TOTP MFA, temporary
 * lockout after repeated failures, new-device alerts, and reauth for sensitive
 * actions. Password-only never yields a usable session — MFA must be satisfied.
 */
@Injectable()
export class AdminAuthService {
  private readonly config: AuthConfig;
  private readonly issuer: string;
  private dummyHash?: Promise<string>;
  // Short-lived, in-memory MFA challenges keyed by hashed challenge token.
  private readonly pending = new Map<string, PendingChallenge>();
  private static readonly INVALID = 'Invalid credentials';

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ADMIN_CREDENTIAL_REPOSITORY) private readonly credentials: AdminCredentialRepository,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    private readonly sessions: SessionService,
    private readonly audit: AuditLogService,
    configService: ConfigService,
  ) {
    this.config = configService.getOrThrow<AuthConfig>(AUTH_CONFIG_KEY);
    this.issuer = 'QiBook';
  }

  async login(
    email: string,
    password: string,
    device: DeviceInfo,
    ctx: RequestContext,
  ): Promise<MfaChallengeResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const { admin } = this.config;

    const decision = await this.rateLimiter.consume(
      `admin:login:${normalizedEmail}`,
      admin.loginMax,
      admin.loginWindowSeconds * 1000,
    );
    if (!decision.allowed) {
      throw new HttpException(
        'Too many attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.users.findByEmail(normalizedEmail);
    const credential = user?.roles.includes(Role.Admin)
      ? await this.credentials.findByUserId(user.id)
      : undefined;

    // Lockout check before verifying, so a locked account cannot be probed.
    if (credential?.lockedUntil && credential.lockedUntil > Date.now()) {
      this.audit.record({
        action: AuditAction.AdminLoginLocked,
        actorId: user?.id,
        entityType: 'user',
        entityId: user?.id,
        correlationId: ctx.correlationId,
        ip: ctx.ip,
      });
      throw new HttpException(
        'Account temporarily locked. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const passwordOk = credential
      ? await verifyPassword(password, credential.passwordHash)
      : await this.verifyAgainstDummy(password);

    if (!user || !credential || !passwordOk) {
      if (credential) await this.registerFailure(credential.userId, credential.failedAttempts, ctx);
      this.audit.record({
        action: AuditAction.AdminLoginFailed,
        actorId: user?.id,
        entityType: 'user',
        entityId: user?.id,
        correlationId: ctx.correlationId,
        ip: ctx.ip,
      });
      throw new UnauthorizedException(AdminAuthService.INVALID);
    }

    // Password verified: clear counters and rate limit, then require MFA.
    if (credential.failedAttempts > 0 || credential.lockedUntil) {
      await this.credentials.update(credential.userId, {
        failedAttempts: 0,
        lockedUntil: undefined,
      });
    }
    await this.rateLimiter.reset(`admin:login:${normalizedEmail}`);

    const challengeToken = generateOpaqueToken();
    this.pending.set(hashToken(challengeToken), {
      userId: user.id,
      device,
      expiresAt: Date.now() + admin.mfaChallengeTtlSeconds * 1000,
    });

    this.audit.record({
      action: AuditAction.AdminLoginSucceeded,
      actorId: user.id,
      entityType: 'user',
      entityId: user.id,
      correlationId: ctx.correlationId,
      ip: ctx.ip,
      metadata: { stage: 'password' },
    });

    return {
      mfaRequired: true,
      mfaEnrolled: Boolean(credential.mfaEnabledAt),
      challengeToken,
      expiresInSeconds: admin.mfaChallengeTtlSeconds,
    };
  }

  async enrollMfa(challengeToken: string): Promise<MfaEnrollResult> {
    const challenge = this.consumePending(challengeToken, { keep: true });
    const user = await this.users.findById(challenge.userId);
    if (!user) throw new UnauthorizedException(AdminAuthService.INVALID);

    const secret = generateTotpSecret();
    // Store the secret but do NOT enable MFA until a code is verified.
    await this.credentials.update(user.id, { mfaSecret: secret });

    return {
      secret,
      otpauthUri: totpKeyUri(secret, user.email ?? user.id, this.issuer),
    };
  }

  async verifyMfa(
    challengeToken: string,
    code: string,
    ctx: RequestContext,
  ): Promise<AdminSessionResult> {
    const challenge = this.consumePending(challengeToken, { keep: true });
    const credential = await this.credentials.findByUserId(challenge.userId);
    const user = await this.users.findById(challenge.userId);
    if (!credential?.mfaSecret || !user) {
      throw new UnauthorizedException('MFA is not set up. Enroll an authenticator first.');
    }

    const ok = verifyTotp(code, credential.mfaSecret, { window: this.config.admin.mfaWindow });
    if (!ok) {
      this.audit.record({
        action: AuditAction.AdminMfaFailed,
        actorId: user.id,
        entityType: 'user',
        entityId: user.id,
        correlationId: ctx.correlationId,
        ip: ctx.ip,
      });
      throw new UnauthorizedException('Invalid verification code');
    }

    // Success: consume the challenge (single-use) and finalize enrollment.
    this.consumePending(challengeToken, { keep: false });
    const firstEnrollment = !credential.mfaEnabledAt;
    if (firstEnrollment) {
      await this.credentials.update(user.id, { mfaEnabledAt: new Date().toISOString() });
      this.audit.record({
        action: AuditAction.AdminMfaEnrolled,
        actorId: user.id,
        entityType: 'user',
        entityId: user.id,
        correlationId: ctx.correlationId,
      });
    }

    await this.users.update(user.id, { lastLoginAt: new Date().toISOString() });
    const issued = await this.sessions.issue(user.id, challenge.device, true, ctx.correlationId);

    this.audit.record({
      action: AuditAction.AdminMfaSucceeded,
      actorId: user.id,
      entityType: 'user',
      entityId: user.id,
      correlationId: ctx.correlationId,
      ip: ctx.ip,
    });

    return {
      accessToken: issued.token,
      tokenType: 'Bearer',
      expiresAt: issued.session.expiresAt,
      isNewDevice: issued.isNewDevice,
      user: toUserView(user),
    };
  }

  /** Re-verify a password for a sensitive action (spec §5.4 reauth). */
  async reauthenticate(userId: string, password: string): Promise<boolean> {
    const credential = await this.credentials.findByUserId(userId);
    if (!credential) return false;
    return verifyPassword(password, credential.passwordHash);
  }

  /**
   * Provision or reset an admin credential. Used by the optional dev seeder and
   * (later) an admin management flow. Not exposed as a public endpoint.
   */
  async provisionAdmin(userId: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);
    await this.credentials.upsert({ userId, passwordHash, failedAttempts: 0 });
  }

  private async registerFailure(
    userId: string,
    currentFailures: number,
    ctx: RequestContext,
  ): Promise<void> {
    const { admin } = this.config;
    const failedAttempts = currentFailures + 1;
    const patch: { failedAttempts: number; lockedUntil?: number } = { failedAttempts };
    if (failedAttempts >= admin.lockoutThreshold) {
      patch.lockedUntil = Date.now() + admin.lockoutSeconds * 1000;
      this.audit.record({
        action: AuditAction.AdminLoginLocked,
        actorId: userId,
        entityType: 'user',
        entityId: userId,
        correlationId: ctx.correlationId,
        ip: ctx.ip,
      });
    }
    await this.credentials.update(userId, patch);
  }

  private async verifyAgainstDummy(password: string): Promise<boolean> {
    if (!this.dummyHash) this.dummyHash = hashPassword(DUMMY_PASSWORD);
    await verifyPassword(password, await this.dummyHash);
    return false;
  }

  private consumePending(challengeToken: string, opts: { keep: boolean }): PendingChallenge {
    const key = hashToken(challengeToken);
    const challenge = this.pending.get(key);
    if (!challenge || challenge.expiresAt <= Date.now()) {
      this.pending.delete(key);
      throw new UnauthorizedException('Challenge expired. Please sign in again.');
    }
    if (!opts.keep) this.pending.delete(key);
    return challenge;
  }
}
