import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { OTP_SENDER, type OtpSender } from '../src/auth/otp/otp-sender';
import { generateTotp } from '../src/auth/crypto';
import { NotificationService } from '../src/notifications/notification.service';

class CapturingSender implements OtpSender {
  lastCode?: string;
  async send(_phone: string, code: string): Promise<void> {
    this.lastCode = code;
  }
}

/** Let fire-and-forget event handlers flush before asserting. */
const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('Notifications (e2e)', () => {
  let app: INestApplication;
  const sender = new CapturingSender();
  const adminEmail = 'admin.notif.e2e@clinic.example';
  const adminPassword = 'e2e-notif-admin-secret-42';
  let adminToken: string;
  let patientToken: string;
  let practitionerId: string;
  let treatmentTypeId: string;
  let dateStr: string;

  const slot = (time: string) => `${dateStr}T${time}:00:00.000Z`;
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    process.env.ADMIN_SEED_EMAIL = adminEmail;
    process.env.ADMIN_SEED_PASSWORD = adminPassword;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OTP_SENDER)
      .useValue(sender)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    const server = app.getHttpServer();

    const login = await request(server)
      .post('/auth/admin/login')
      .send({ email: adminEmail, password: adminPassword })
      .expect(200);
    const challengeToken = login.body.challengeToken as string;
    const enroll = await request(server)
      .post('/auth/admin/mfa/enroll')
      .send({ challengeToken })
      .expect(200);
    const verify = await request(server)
      .post('/auth/admin/mfa/verify')
      .send({ challengeToken, code: generateTotp(enroll.body.secret as string) })
      .expect(200);
    adminToken = verify.body.accessToken as string;

    await request(server).post('/auth/otp/request').send({ phone: '0508889900' }).expect(200);
    const patientVerify = await request(server)
      .post('/auth/otp/verify')
      .send({ phone: '0508889900', code: sender.lastCode })
      .expect(200);
    patientToken = patientVerify.body.accessToken as string;

    const treatment = await request(server)
      .post('/admin/treatment-types')
      .set(auth(adminToken))
      .send({ name: 'Acupuncture', durationMinutes: 60, bookableOnline: true })
      .expect(201);
    treatmentTypeId = treatment.body.id as string;

    const practitioner = await request(server)
      .post('/admin/practitioners')
      .set(auth(adminToken))
      .send({ displayName: 'Dr. Chen', timezone: 'UTC' })
      .expect(201);
    practitionerId = practitioner.body.id as string;

    const target = new Date(Date.now() + 10 * 86_400_000);
    dateStr = target.toISOString().slice(0, 10);
    const weekday = new Date(`${dateStr}T00:00:00Z`).getUTCDay();

    await request(server)
      .post(`/admin/practitioners/${practitionerId}/availability-rules`)
      .set(auth(adminToken))
      .send({ dayOfWeek: weekday, startTime: '09:00', endTime: '17:00' })
      .expect(201);

    await request(server)
      .patch('/admin/clinic-settings')
      .set(auth(adminToken))
      .send({ timezone: 'UTC' })
      .expect(200);
  });

  afterAll(async () => {
    delete process.env.ADMIN_SEED_EMAIL;
    delete process.env.ADMIN_SEED_PASSWORD;
    await app.close();
  });

  it('enqueues a consented WhatsApp confirmation on booking and dispatches it', async () => {
    const server = app.getHttpServer();
    await request(server)
      .post('/me/consents')
      .set(auth(patientToken))
      .send({ type: 'whatsapp_service', status: 'granted' })
      .expect(201);

    const booked = await request(server)
      .post('/appointments')
      .set(auth(patientToken))
      .send({ practitionerId, treatmentTypeId, startAt: slot('09') })
      .expect(201);
    await flush();

    const list = await request(server)
      .get('/admin/notifications')
      .query({ type: 'appointment_confirmation', channel: 'whatsapp' })
      .set(auth(adminToken))
      .expect(200);
    const notification = list.body.find(
      (n: { relatedId: string }) => n.relatedId === booked.body.id,
    );
    expect(notification).toBeDefined();
    expect(notification.status).toBe('pending');
    expect(notification.subject).toBe('התור שלך אושר');

    const dispatched = await app.get(NotificationService).dispatchPending();
    expect(dispatched).toBeGreaterThanOrEqual(1);

    const after = await request(server)
      .get(`/admin/notifications/${notification.id}`)
      .set(auth(adminToken))
      .expect(200);
    expect(after.body.status).toBe('sent');
  });

  it('skips a channel the patient has not consented to (email)', async () => {
    const server = app.getHttpServer();
    // Give the patient an email so the channel has a recipient, but do not grant
    // the service_email consent.
    await request(server)
      .patch('/me')
      .set(auth(patientToken))
      .send({ email: 'patient.notif@example.com' })
      .expect(200);

    const booked = await request(server)
      .post('/appointments')
      .set(auth(patientToken))
      .send({ practitionerId, treatmentTypeId, startAt: slot('11') })
      .expect(201);
    await flush();

    const list = await request(server)
      .get('/admin/notifications')
      .query({ channel: 'email' })
      .set(auth(adminToken))
      .expect(200);
    const email = list.body.find((n: { relatedId: string }) => n.relatedId === booked.body.id);
    expect(email.status).toBe('skipped');
    expect(email.error).toBe('consent_not_granted');
  });

  it('rejects notification access for non-admins', async () => {
    await request(app.getHttpServer())
      .get('/admin/notifications')
      .set(auth(patientToken))
      .expect(403);
  });
});
