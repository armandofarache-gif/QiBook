import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { AUTH_CONFIG_KEY, loadAuthConfig, type AuthConfig } from '../auth.config';
import {
  InMemoryDeviceRepository,
  InMemoryOtpChallengeRepository,
  InMemorySessionRepository,
  InMemoryUserRepository,
} from '../persistence/in-memory.repositories';
import { InMemoryRateLimiter } from '../rate-limit/rate-limiter';
import { SessionService } from '../sessions/session.service';
import { OtpService, type RequestContext } from './otp.service';
import type { OtpSender } from './otp-sender';

class CapturingSender implements OtpSender {
  lastCode?: string;
  lastPhone?: string;
  async send(phone: string, code: string): Promise<void> {
    this.lastPhone = phone;
    this.lastCode = code;
  }
}

function configStub(config: AuthConfig): ConfigService {
  return {
    getOrThrow: (key: string) => (key === AUTH_CONFIG_KEY ? config : undefined),
  } as unknown as ConfigService;
}

const ctx: RequestContext = { ip: '127.0.0.1', userAgent: 'jest' };

function build(overrides: NodeJS.ProcessEnv = {}) {
  const config = loadAuthConfig(overrides);
  const users = new InMemoryUserRepository();
  const challenges = new InMemoryOtpChallengeRepository();
  const devices = new InMemoryDeviceRepository();
  const sessionsRepo = new InMemorySessionRepository();
  const audit = new AuditLogService();
  const rateLimiter = new InMemoryRateLimiter();
  const sender = new CapturingSender();
  const sessionService = new SessionService(sessionsRepo, devices, audit, configStub(config));
  const service = new OtpService(
    challenges,
    users,
    rateLimiter,
    sender,
    sessionService,
    audit,
    configStub(config),
  );
  return { service, sender, users, sessionService };
}

describe('OtpService', () => {
  it('issues a session for a correct code and creates the patient', async () => {
    const { service, sender, users } = build();
    await service.request({ phone: '0501234567' }, ctx);
    expect(sender.lastCode).toMatch(/^\d{6}$/);

    const result = await service.verify({ phone: '0501234567', code: sender.lastCode! }, ctx);
    expect(result.accessToken).toBeTruthy();
    expect(result.tokenType).toBe('Bearer');
    expect(result.user.roles).toContain('patient');

    const stored = await users.findByPhone('+972501234567');
    expect(stored?.status).toBe('pending_profile');
  });

  it('rejects an incorrect code with a uniform error', async () => {
    const { service, sender } = build();
    await service.request({ phone: '0501234567' }, ctx);
    const wrong = sender.lastCode === '000000' ? '111111' : '000000';
    await expect(service.verify({ phone: '0501234567', code: wrong }, ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('prevents replay by consuming the code after success', async () => {
    const { service, sender } = build();
    await service.request({ phone: '0501234567' }, ctx);
    const code = sender.lastCode!;
    await service.verify({ phone: '0501234567', code }, ctx);
    await expect(service.verify({ phone: '0501234567', code }, ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('normalizes local and E.164 phone numbers to the same account', async () => {
    const { service, sender, users } = build();
    await service.request({ phone: '0501234567' }, ctx);
    await service.verify({ phone: '+972501234567', code: sender.lastCode! }, ctx);
    const all = await users.findByPhone('+972501234567');
    expect(all).toBeDefined();
  });

  it('rate limits repeated OTP requests', async () => {
    const { service } = build({ OTP_REQUEST_MAX: '2' });
    await service.request({ phone: '0501234567' }, ctx);
    await service.request({ phone: '0501234567' }, ctx);
    await expect(service.request({ phone: '0501234567' }, ctx)).rejects.toMatchObject({
      status: 429,
    });
  });

  it('locks out after exhausting verification attempts', async () => {
    const { service, sender } = build({ OTP_MAX_ATTEMPTS: '2' });
    await service.request({ phone: '0501234567' }, ctx);
    const correct = sender.lastCode!;
    const wrong = correct === '000000' ? '111111' : '000000';
    await expect(service.verify({ phone: '0501234567', code: wrong }, ctx)).rejects.toBeTruthy();
    await expect(service.verify({ phone: '0501234567', code: wrong }, ctx)).rejects.toBeTruthy();
    // Attempts exhausted: even the correct code is now rejected.
    await expect(
      service.verify({ phone: '0501234567', code: correct }, ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
