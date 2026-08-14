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

describe('Clinic configuration (e2e)', () => {
  let app: INestApplication;
  const sender = new CapturingSender();
  const adminEmail = 'admin.clinic.e2e@clinic.example';
  const adminPassword = 'e2e-clinic-admin-secret-42';
  let adminToken: string;
  let patientToken: string;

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

    // A patient token to assert RBAC on admin routes.
    await request(server).post('/auth/otp/request').send({ phone: '0507654321' }).expect(200);
    const patientVerify = await request(server)
      .post('/auth/otp/verify')
      .send({ phone: '0507654321', code: sender.lastCode })
      .expect(200);
    patientToken = patientVerify.body.accessToken as string;
  });

  afterAll(async () => {
    delete process.env.ADMIN_SEED_EMAIL;
    delete process.env.ADMIN_SEED_PASSWORD;
    await app.close();
  });

  it('starts with an empty public treatment catalogue', async () => {
    await request(app.getHttpServer()).get('/treatment-types').expect(200).expect([]);
  });

  it('lets an admin create a treatment that then appears publicly', async () => {
    const server = app.getHttpServer();
    const created = await request(server)
      .post('/admin/treatment-types')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Acupuncture', durationMinutes: 60, price: 280, currency: 'ILS' })
      .expect(201);
    expect(created.body.id).toBeTruthy();

    const publicList = await request(server).get('/treatment-types').expect(200);
    expect(publicList.body).toHaveLength(1);
    expect(publicList.body[0].name).toBe('Acupuncture');
  });

  it('validates treatment payloads', async () => {
    await request(app.getHttpServer())
      .post('/admin/treatment-types')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '', durationMinutes: 0 })
      .expect(400);
  });

  it('rejects admin routes without an admin role', async () => {
    const server = app.getHttpServer();
    await request(server).get('/admin/treatment-types').expect(401);
    if (patientToken) {
      await request(server)
        .get('/admin/treatment-types')
        .set('Authorization', `Bearer ${patientToken}`)
        .expect(403);
    }
  });

  it('exposes seeded holidays publicly and lets admins set behavior', async () => {
    const server = app.getHttpServer();
    const holidays = await request(server).get('/holidays').expect(200);
    expect(holidays.body.length).toBeGreaterThan(0);
    const holidayId = holidays.body[0].id as string;

    const updated = await request(server)
      .put(`/admin/holidays/${holidayId}/behavior`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'open_as_usual' })
      .expect(200);
    expect(updated.body.effectiveBehavior).toBe('open_as_usual');
  });

  it('reads and updates the singleton clinic settings', async () => {
    const server = app.getHttpServer();
    await request(server).get('/clinic-settings').expect(200);

    const updated = await request(server)
      .patch('/admin/clinic-settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'QiBook Test Clinic', timezone: 'Asia/Jerusalem' })
      .expect(200);
    expect(updated.body.name).toBe('QiBook Test Clinic');

    const publicSettings = await request(server).get('/clinic-settings').expect(200);
    expect(publicSettings.body.name).toBe('QiBook Test Clinic');
  });
});
