import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { Role } from '@qibook/shared-types';
import { randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { AUTH_CONFIG_KEY, loadAuthConfig, type AuthConfig } from '../auth.config';
import { generateTotp } from '../crypto';
import {
  InMemoryAdminCredentialRepository,
  InMemoryDeviceRepository,
  InMemorySessionRepository,
  InMemoryUserRepository,
} from '../persistence/in-memory.repositories';
import { InMemoryRateLimiter } from '../rate-limit/rate-limiter';
import { SessionService } from '../sessions/session.service';
import { AdminAuthService } from './admin-auth.service';
import type { RequestContext } from '../otp/otp.service';

function configStub(config: AuthConfig): ConfigService {
  return {
    getOrThrow: (key: string) => (key === AUTH_CONFIG_KEY ? config : undefined),
  } as unknown as ConfigService;
}

const ctx: RequestContext = { ip: '127.0.0.1', userAgent: 'jest' };
const device = { fingerprint: 'device-1234', label: 'Test' };

async function build(overrides: NodeJS.ProcessEnv = {}) {
  const config = loadAuthConfig(overrides);
  const users = new InMemoryUserRepository();
  const credentials = new InMemoryAdminCredentialRepository();
  const devices = new InMemoryDeviceRepository();
  const sessionsRepo = new InMemorySessionRepository();
  const audit = new AuditLogService();
  const rateLimiter = new InMemoryRateLimiter();
  const sessionService = new SessionService(sessionsRepo, devices, audit, configStub(config));
  const service = new AdminAuthService(
    users,
    credentials,
    rateLimiter,
    sessionService,
    audit,
    configStub(config),
  );
  const admin = await users.create({
    id: randomUUID(),
    phone: '',
    email: 'admin@clinic.example',
    language: 'he',
    roles: [Role.Admin],
    status: 'active',
    createdAt: new Date().toISOString(),
  });
  await service.provisionAdmin(admin.id, 'sup3r-secret-pass');
  return { service, users, credentials, admin, sessionService };
}

describe('AdminAuthService', () => {
  it('requires MFA and issues a session after full login flow', async () => {
    const { service } = await build();
    const challenge = await service.login('admin@clinic.example', 'sup3r-secret-pass', device, ctx);
    expect(challenge.mfaRequired).toBe(true);
    expect(challenge.mfaEnrolled).toBe(false);

    const enroll = await service.enrollMfa(challenge.challengeToken);
    expect(enroll.secret).toBeTruthy();
    expect(enroll.otpauthUri).toContain('otpauth://totp/');

    const code = generateTotp(enroll.secret);
    const session = await service.verifyMfa(challenge.challengeToken, code, ctx);
    expect(session.accessToken).toBeTruthy();
    expect(session.user.roles).toContain('admin');
  });

  it('never issues a session on password alone', async () => {
    const { service, sessionService, admin } = await build();
    await service.login('admin@clinic.example', 'sup3r-secret-pass', device, ctx);
    const sessions = await sessionService.listSessions(admin.id);
    expect(sessions).toHaveLength(0);
  });

  it('rejects a wrong password with a uniform error', async () => {
    const { service } = await build();
    await expect(
      service.login('admin@clinic.example', 'wrong-pass', device, ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an unknown email without leaking existence', async () => {
    const { service } = await build();
    await expect(
      service.login('nobody@clinic.example', 'whatever', device, ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('temporarily locks the account after repeated failures', async () => {
    const { service } = await build({ ADMIN_LOCKOUT_THRESHOLD: '3' });
    for (let i = 0; i < 3; i += 1) {
      await expect(
        service.login('admin@clinic.example', 'wrong-pass', device, ctx),
      ).rejects.toBeTruthy();
    }
    // Even the correct password is now refused (429) while locked.
    await expect(
      service.login('admin@clinic.example', 'sup3r-secret-pass', device, ctx),
    ).rejects.toMatchObject({ status: 429 });
  });

  it('rejects an invalid TOTP code', async () => {
    const { service } = await build();
    const challenge = await service.login('admin@clinic.example', 'sup3r-secret-pass', device, ctx);
    await service.enrollMfa(challenge.challengeToken);
    await expect(service.verifyMfa(challenge.challengeToken, '000000', ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
