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

describe('Waiting list (e2e)', () => {
  let app: INestApplication;
  const sender = new CapturingSender();
  const adminEmail = 'admin.wl.e2e@clinic.example';
  const adminPassword = 'e2e-wl-admin-secret-42';
  let adminToken: string;
  let patientAToken: string;
  let patientBToken: string;
  let practitionerId: string;
  let treatmentTypeId: string;
  let dateStr: string;

  const slot = (time: string) => `${dateStr}T${time}:00:00.000Z`;
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  const patientLogin = async (phone: string): Promise<string> => {
    const server = app.getHttpServer();
    await request(server).post('/auth/otp/request').send({ phone }).expect(200);
    const verify = await request(server)
      .post('/auth/otp/verify')
      .send({ phone, code: sender.lastCode })
      .expect(200);
    return verify.body.accessToken as string;
  };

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

    patientAToken = await patientLogin('0507770001');
    patientBToken = await patientLogin('0507770002');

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

  it('lets a patient join the waiting list and admin view it', async () => {
    const server = app.getHttpServer();
    const joined = await request(server)
      .post('/waiting-list')
      .set(auth(patientBToken))
      .send({ treatmentTypeId, dateFrom: dateStr, dateTo: dateStr })
      .expect(201);
    expect(joined.body.status).toBe('active');

    const mine = await request(server).get('/waiting-list').set(auth(patientBToken)).expect(200);
    expect(mine.body).toHaveLength(1);

    const adminView = await request(server)
      .get('/admin/waiting-list')
      .set(auth(adminToken))
      .expect(200);
    expect(adminView.body.some((e: { id: string }) => e.id === joined.body.id)).toBe(true);
  });

  it('cancelling an appointment offers the slot and accept books it', async () => {
    const server = app.getHttpServer();

    // Patient A books the 09:00 slot.
    const booked = await request(server)
      .post('/appointments')
      .set(auth(patientAToken))
      .send({ practitionerId, treatmentTypeId, startAt: slot('09') })
      .expect(201);

    // Patient A cancels, freeing the slot.
    await request(server)
      .post(`/appointments/${booked.body.id}/cancel`)
      .set(auth(patientAToken))
      .send({})
      .expect(200);

    // Patient B (already on the list) received a pending offer.
    const offers = await request(server)
      .get('/waiting-list/offers')
      .set(auth(patientBToken))
      .expect(200);
    expect(offers.body).toHaveLength(1);
    expect(offers.body[0].startAt).toBe(slot('09'));

    // Accepting books an appointment from the offer.
    const accepted = await request(server)
      .post(`/waiting-list/offers/${offers.body[0].id}/accept`)
      .set(auth(patientBToken))
      .expect(200);
    expect(accepted.body.appointmentId).toBeDefined();

    // The offer is consumed; nothing pending remains.
    const after = await request(server)
      .get('/waiting-list/offers')
      .set(auth(patientBToken))
      .expect(200);
    expect(after.body).toHaveLength(0);
  });

  it('rejects joining for a non-existent treatment', async () => {
    await request(app.getHttpServer())
      .post('/waiting-list')
      .set(auth(patientBToken))
      .send({ treatmentTypeId: 'missing', dateFrom: dateStr, dateTo: dateStr })
      .expect(404);
  });
});
