import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Role } from '@qibook/shared-types';
import { AuditAction, AuditLogService } from '../auth/audit/audit-log.service';
import type { OtpService } from '../auth/otp/otp.service';
import {
  InMemoryDeviceRepository,
  InMemorySessionRepository,
  InMemoryUserRepository,
} from '../auth/persistence/in-memory.repositories';
import type { User } from '../auth/persistence/entities';
import { InMemoryAppointmentRepository } from '../appointments/persistence/in-memory.repositories';
import { ConsentService } from '../profile/consent.service';
import { InMemoryConsentRepository } from '../profile/persistence/in-memory.repositories';
import { DataRightsService } from './data-rights.service';

const VALID_CODE = '123456';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    phone: '+972501112233',
    email: 'noa@example.com',
    firstName: 'Noa',
    lastName: 'Levi',
    language: 'he',
    roles: [Role.Patient],
    status: 'active',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('DataRightsService', () => {
  let users: InMemoryUserRepository;
  let devices: InMemoryDeviceRepository;
  let sessions: InMemorySessionRepository;
  let appointments: InMemoryAppointmentRepository;
  let consentRepo: InMemoryConsentRepository;
  let consents: ConsentService;
  let audit: AuditLogService;
  let service: DataRightsService;
  let reauthCalls: Array<{ phone: string; code: string }>;

  const ctx = { ip: '203.0.113.9', userAgent: 'jest' };

  const otp = {
    async reauthenticate(phone: string, code: string): Promise<void> {
      reauthCalls.push({ phone, code });
      if (code !== VALID_CODE) throw new UnauthorizedException('Invalid or expired code');
    },
  } as unknown as OtpService;

  beforeEach(async () => {
    reauthCalls = [];
    users = new InMemoryUserRepository();
    devices = new InMemoryDeviceRepository();
    sessions = new InMemorySessionRepository();
    appointments = new InMemoryAppointmentRepository();
    consentRepo = new InMemoryConsentRepository();
    const legal = {
      findCurrent: async () => undefined,
    } as unknown as import('../legal/legal.service').LegalService;
    consents = new ConsentService(consentRepo, users, legal);
    audit = new AuditLogService();
    service = new DataRightsService(users, devices, sessions, appointments, consents, otp, audit);
    await users.create(makeUser());
  });

  describe('exportData', () => {
    it('reauthenticates and returns the profile and consents', async () => {
      await consents.record('user-1', { type: 'terms', status: 'granted' }, { source: 'test' });
      const result = await service.exportData('user-1', VALID_CODE, ctx);

      expect(reauthCalls).toEqual([{ phone: '+972501112233', code: VALID_CODE }]);
      expect(result.profile).toMatchObject({ id: 'user-1', firstName: 'Noa' });
      expect(result.consents.current).toHaveLength(6);
      expect(result.consents.history).toHaveLength(1);
      expect(audit.list().some((r) => r.action === AuditAction.DataExported)).toBe(true);
    });

    it('rejects a bad code without emitting an export event', async () => {
      await expect(service.exportData('user-1', 'wrong', ctx)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(audit.list().some((r) => r.action === AuditAction.DataExported)).toBe(false);
    });
  });

  describe('previewDeletion', () => {
    it('describes scope without side effects', () => {
      const scope = service.previewDeletion();
      expect(scope.irreversible).toBe(true);
      expect(scope.anonymized.length).toBeGreaterThan(0);
      expect(scope.retained.length).toBeGreaterThan(0);
    });
  });

  describe('confirmDeletion', () => {
    it('anonymizes identity, revokes sessions, and records audit events', async () => {
      const revoke = jest.spyOn(sessions, 'revokeAllForUser');
      const result = await service.confirmDeletion('user-1', VALID_CODE, ctx);

      expect(result.status).toBe('deleted');
      const user = await users.findById('user-1');
      expect(user).toMatchObject({ status: 'disabled', firstName: undefined, phone: '' });
      expect(user?.email).toBeUndefined();
      expect(user?.deletedAt).toBeDefined();
      expect(revoke).toHaveBeenCalledWith('user-1', expect.any(String));
      const actions = audit.list().map((r) => r.action);
      expect(actions).toContain(AuditAction.AccountDeletionRequested);
      expect(actions).toContain(AuditAction.AccountDeleted);
    });

    it('rejects a bad code and leaves the account intact', async () => {
      await expect(service.confirmDeletion('user-1', 'wrong', ctx)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      const user = await users.findById('user-1');
      expect(user).toMatchObject({ status: 'active', firstName: 'Noa' });
    });

    it('is not repeatable once the account is deleted', async () => {
      await service.confirmDeletion('user-1', VALID_CODE, ctx);
      await expect(service.confirmDeletion('user-1', VALID_CODE, ctx)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });
});
