import { ConfigService } from '@nestjs/config';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { AUTH_CONFIG_KEY, loadAuthConfig, type AuthConfig } from '../auth.config';
import {
  InMemoryDeviceRepository,
  InMemorySessionRepository,
} from '../persistence/in-memory.repositories';
import { SessionService } from './session.service';

function configStub(config: AuthConfig): ConfigService {
  return {
    getOrThrow: (key: string) => (key === AUTH_CONFIG_KEY ? config : undefined),
  } as unknown as ConfigService;
}

function build(overrides: NodeJS.ProcessEnv = {}) {
  const config = loadAuthConfig(overrides);
  const devices = new InMemoryDeviceRepository();
  const sessionsRepo = new InMemorySessionRepository();
  const audit = new AuditLogService();
  const service = new SessionService(sessionsRepo, devices, audit, configStub(config));
  return { service };
}

const device = { fingerprint: 'fp-abcdef12', label: 'Phone' };

describe('SessionService', () => {
  it('issues and validates an opaque token', async () => {
    const { service } = build();
    const issued = await service.issue('user-1', device, true);
    expect(issued.isNewDevice).toBe(true);
    const session = await service.validate(issued.token);
    expect(session?.userId).toBe('user-1');
  });

  it('reuses an existing device for the same fingerprint', async () => {
    const { service } = build();
    const first = await service.issue('user-1', device, true);
    const second = await service.issue('user-1', device, true);
    expect(second.isNewDevice).toBe(false);
    expect(second.device.id).toBe(first.device.id);
  });

  it('rejects a revoked token', async () => {
    const { service } = build();
    const issued = await service.issue('user-1', device, true);
    await service.revokeSession('user-1', issued.session.id);
    expect(await service.validate(issued.token)).toBeUndefined();
  });

  it('rejects an expired token', async () => {
    const { service } = build({ SESSION_TTL_SECONDS: '1' });
    const issued = await service.issue('user-1', device, true);
    jest.useFakeTimers().setSystemTime(Date.now() + 2000);
    expect(await service.validate(issued.token)).toBeUndefined();
    jest.useRealTimers();
  });

  it("prevents revoking another user's session", async () => {
    const { service } = build();
    const issued = await service.issue('user-1', device, true);
    await expect(service.revokeSession('user-2', issued.session.id)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('404s when revoking a missing session', async () => {
    const { service } = build();
    await expect(service.revokeSession('user-1', 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('revokes all sessions except the current one', async () => {
    const { service } = build();
    const a = await service.issue('user-1', { fingerprint: 'fp-a1b2c3d4' }, true);
    await service.issue('user-1', { fingerprint: 'fp-e5f6a7b8' }, true);
    const revoked = await service.revokeAll('user-1', a.session.id);
    expect(revoked).toBe(1);
    expect(await service.validate(a.token)).toBeDefined();
  });

  it('revoking a device also revokes its sessions', async () => {
    const { service } = build();
    const issued = await service.issue('user-1', device, true);
    await service.revokeDevice('user-1', issued.device.id);
    expect(await service.validate(issued.token)).toBeUndefined();
    expect(await service.listDevices('user-1')).toHaveLength(0);
  });
});
