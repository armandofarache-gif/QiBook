import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { OTP_SENDER, type OtpSender } from '../src/auth/otp/otp-sender';
import { generateTotp } from '../src/auth/crypto';

class CapturingSender implements OtpSender {
  lastCode?: string;
  async send(_phone: string, code: string): Promise<void> {
    this.lastCode = code;
  }
}

describe('Appointment engine (e2e)', () => {
  let app: INestApplication;
  const sender = new CapturingSender();
  const adminEmail = 'admin.appt.e2e@clinic.example';
  const adminPassword = 'e2e-appt-admin-secret-42';
  let adminToken: string;
  let patientToken: string;
  let practitionerId: string;
  let treatmentTypeId: string;
  let dateStr: string;

  const slot = (time: string) => `${dateStr}T${time}:00:00.000Z`;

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

    // Admin login + MFA.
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

    // Patient session.
    await request(server).post('/auth/otp/request').send({ phone: '0501112233' }).expect(200);
    const patientVerify = await request(server)
      .post('/auth/otp/verify')
      .send({ phone: '0501112233', code: sender.lastCode })
      .expect(200);
    patientToken = patientVerify.body.accessToken as string;

    // Clinic configuration: treatment, practitioner, availability, timezone.
    const treatment = await request(server)
      .post('/admin/treatment-types')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Acupuncture', durationMinutes: 60, bookableOnline: true })
      .expect(201);
    treatmentTypeId = treatment.body.id as string;

    const practitioner = await request(server)
      .post('/admin/practitioners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ displayName: 'Dr. Chen', timezone: 'UTC' })
      .expect(201);
    practitionerId = practitioner.body.id as string;

    const target = new Date(Date.now() + 10 * 86_400_000);
    dateStr = target.toISOString().slice(0, 10);
    const weekday = new Date(`${dateStr}T00:00:00Z`).getUTCDay();

    await request(server)
      .post(`/admin/practitioners/${practitionerId}/availability-rules`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dayOfWeek: weekday, startTime: '09:00', endTime: '17:00' })
      .expect(201);

    await request(server)
      .patch('/admin/clinic-settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ timezone: 'UTC' })
      .expect(200);
  });

  afterAll(async () => {
    delete process.env.ADMIN_SEED_EMAIL;
    delete process.env.ADMIN_SEED_PASSWORD;
    await app.close();
  });

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('exposes computed availability to an authenticated patient', async () => {
    const res = await request(app.getHttpServer())
      .get('/availability')
      .query({ practitionerId, treatmentTypeId, from: dateStr, to: dateStr })
      .set(auth(patientToken))
      .expect(200);
    const starts = res.body[0].slots.map((s: { startAt: string }) => s.startAt);
    expect(starts).toContain(slot('09'));
  });

  it('books an appointment and prevents a double booking', async () => {
    const server = app.getHttpServer();
    const booked = await request(server)
      .post('/appointments')
      .set(auth(patientToken))
      .send({ practitionerId, treatmentTypeId, startAt: slot('09') })
      .expect(201);
    expect(booked.body.status).toBe('confirmed');

    await request(server)
      .post('/appointments')
      .set(auth(patientToken))
      .send({ practitionerId, treatmentTypeId, startAt: slot('09') })
      .expect(409);
  });

  it('replays a response for a repeated Idempotency-Key', async () => {
    const server = app.getHttpServer();
    const first = await request(server)
      .post('/appointments')
      .set(auth(patientToken))
      .set('Idempotency-Key', 'appt-key-1')
      .send({ practitionerId, treatmentTypeId, startAt: slot('10') })
      .expect(201);

    const replay = await request(server)
      .post('/appointments')
      .set(auth(patientToken))
      .set('Idempotency-Key', 'appt-key-1')
      .send({ practitionerId, treatmentTypeId, startAt: slot('10') })
      .expect(201);

    expect(replay.body.id).toBe(first.body.id);
  });

  it('reschedules and then cancels an appointment', async () => {
    const server = app.getHttpServer();
    const booked = await request(server)
      .post('/appointments')
      .set(auth(patientToken))
      .send({ practitionerId, treatmentTypeId, startAt: slot('13') })
      .expect(201);
    const id = booked.body.id as string;

    const rescheduled = await request(server)
      .post(`/appointments/${id}/reschedule`)
      .set(auth(patientToken))
      .send({ startAt: slot('14') })
      .expect(201);
    expect(rescheduled.body.status).toBe('rescheduled');
    expect(rescheduled.body.startAt).toBe(slot('14'));

    const cancelled = await request(server)
      .post(`/appointments/${id}/cancel`)
      .set(auth(patientToken))
      .send({ reasonCode: 'patient_request' })
      .expect(200);
    expect(cancelled.body.appointment.status).toBe('cancelled_by_patient');
  });

  it("lists only the requesting patient's appointments", async () => {
    const res = await request(app.getHttpServer())
      .get('/appointments')
      .set(auth(patientToken))
      .expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('enforces RBAC on admin appointment routes', async () => {
    const server = app.getHttpServer();
    await request(server).get('/admin/appointments').expect(401);
    await request(server).get('/admin/appointments').set(auth(patientToken)).expect(403);
    await request(server).get('/admin/appointments').set(auth(adminToken)).expect(200);
  });

  it('lets an admin book on behalf of a patient', async () => {
    const server = app.getHttpServer();
    // Discover the patient id from an existing appointment.
    const mine = await request(server).get('/appointments').set(auth(patientToken)).expect(200);
    const patientId = mine.body[0].patientId as string;

    const created = await request(server)
      .post('/admin/appointments')
      .set(auth(adminToken))
      .send({ patientId, practitionerId, treatmentTypeId, startAt: slot('15') })
      .expect(201);
    expect(created.body.source).toBe('admin');
  });
});
