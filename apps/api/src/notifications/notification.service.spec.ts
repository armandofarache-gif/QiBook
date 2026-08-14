import { InMemoryUserRepository } from '../auth/persistence/in-memory.repositories';
import { InMemoryConsentRepository } from '../profile/persistence/in-memory.repositories';
import { ConsentService } from '../profile/consent.service';
import { Role } from '@qibook/shared-types';
import type { LegalService } from '../legal/legal.service';
import type { UserRepository } from '../auth/persistence/repositories';
import { InMemoryNotificationRepository } from './persistence/in-memory.repositories';
import { NotificationService } from './notification.service';
import { LogNotificationChannel } from './channels/log.channel';
import type { NotificationChannel, OutboundMessage } from './channels/notification-channel';

class FailingChannel implements NotificationChannel {
  readonly channel = 'whatsapp' as const;
  async send(_message: OutboundMessage): Promise<void> {
    throw new Error('provider down');
  }
}

describe('NotificationService', () => {
  let users: InMemoryUserRepository;
  let notifications: InMemoryNotificationRepository;
  let consentRepo: InMemoryConsentRepository;
  let consents: ConsentService;

  const legal = { findCurrent: async () => undefined } as unknown as LegalService;

  const makeService = (channels: NotificationChannel[]) =>
    new NotificationService(notifications, users as unknown as UserRepository, consents, channels);

  const seedUser = async () => {
    await users.create({
      id: 'patient-1',
      phone: '+972501112233',
      email: 'noa@example.com',
      firstName: 'Noa',
      lastName: 'Levi',
      language: 'he',
      roles: [Role.Patient],
      status: 'active',
      createdAt: new Date().toISOString(),
    });
  };

  const grant = async (type: 'whatsapp_service' | 'service_email' | 'push') => {
    await consents.record('patient-1', { type, status: 'granted' }, { source: 'test' });
  };

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    notifications = new InMemoryNotificationRepository();
    consentRepo = new InMemoryConsentRepository();
    consents = new ConsentService(consentRepo, users as unknown as UserRepository, legal);
    await seedUser();
  });

  const ctx = { startAt: '2026-09-01T09:00:00.000Z', timezone: 'Asia/Jerusalem' };

  it('enqueues pending rows only for consented channels', async () => {
    await grant('whatsapp_service');
    const service = makeService([
      new LogNotificationChannel('whatsapp'),
      new LogNotificationChannel('email'),
    ]);

    const rows = await service.enqueue({
      userId: 'patient-1',
      type: 'appointment_confirmation',
      context: ctx,
    });

    const whatsapp = rows.find((r) => r.channel === 'whatsapp');
    const email = rows.find((r) => r.channel === 'email');
    expect(whatsapp?.status).toBe('pending');
    expect(email?.status).toBe('skipped');
    expect(email?.error).toBe('consent_not_granted');
    // Push has no recipient (no device token store) → no row.
    expect(rows.find((r) => r.channel === 'push')).toBeUndefined();
  });

  it('renders the Hebrew subject/body for the recipient locale', async () => {
    await grant('whatsapp_service');
    const service = makeService([new LogNotificationChannel('whatsapp')]);
    const [row] = await service.enqueue({
      userId: 'patient-1',
      type: 'appointment_confirmation',
      context: ctx,
    });
    expect(row.locale).toBe('he');
    expect(row.subject).toBe('התור שלך אושר');
    expect(row.body).toContain('נקבע');
  });

  it('dispatchPending marks consented messages sent', async () => {
    await grant('whatsapp_service');
    const service = makeService([new LogNotificationChannel('whatsapp')]);
    await service.enqueue({ userId: 'patient-1', type: 'appointment_confirmation', context: ctx });

    const sent = await service.dispatchPending();
    expect(sent).toBe(1);
    const [row] = await service.list({ channel: 'whatsapp' });
    expect(row.status).toBe('sent');
    expect(row.sentAt).toBeDefined();
    expect(row.attempts).toBe(1);
  });

  it('records a failed delivery without throwing', async () => {
    await grant('whatsapp_service');
    const service = makeService([new FailingChannel()]);
    await service.enqueue({ userId: 'patient-1', type: 'appointment_confirmation', context: ctx });

    const sent = await service.dispatchPending();
    expect(sent).toBe(0);
    const [row] = await service.list({ channel: 'whatsapp' });
    expect(row.status).toBe('failed');
    expect(row.error).toBe('provider down');
    expect(row.attempts).toBe(1);
  });

  it('returns no rows for an unknown user', async () => {
    const service = makeService([new LogNotificationChannel('whatsapp')]);
    const rows = await service.enqueue({
      userId: 'ghost',
      type: 'appointment_confirmation',
      context: ctx,
    });
    expect(rows).toHaveLength(0);
  });
});
