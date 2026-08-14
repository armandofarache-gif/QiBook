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

describe('Auth (e2e)', () => {
  let app: INestApplication;
  const sender = new CapturingSender();
  const adminEmail = 'admin.e2e@clinic.example';
  const adminPassword = 'e2e-admin-secret-42';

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
  });

  afterAll(async () => {
    delete process.env.ADMIN_SEED_EMAIL;
    delete process.env.ADMIN_SEED_PASSWORD;
    await app.close();
  });

  it('rejects protected routes without a token', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('keeps public health endpoints accessible', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
  });

  it('runs the full patient OTP flow and logs out', async () => {
    const server = app.getHttpServer();

    await request(server).post('/auth/otp/request').send({ phone: '0509876543' }).expect(200);
    expect(sender.lastCode).toMatch(/^\d{6}$/);

    const verify = await request(server)
      .post('/auth/otp/verify')
      .send({ phone: '0509876543', code: sender.lastCode })
      .expect(200);
    const token = verify.body.accessToken as string;
    expect(token).toBeTruthy();
    expect(verify.body.user.roles).toContain('patient');

    const me = await request(server)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(me.body.user.roles).toContain('patient');

    const sessions = await request(server)
      .get('/auth/sessions')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(sessions.body).toHaveLength(1);
    expect(sessions.body[0].current).toBe(true);

    await request(server)
      .delete('/auth/session')
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    // Token is revoked after logout.
    await request(server).get('/auth/me').set('Authorization', `Bearer ${token}`).expect(401);
  });

  it('rejects an invalid OTP code uniformly', async () => {
    const server = app.getHttpServer();
    await request(server).post('/auth/otp/request').send({ phone: '0501112233' }).expect(200);
    const wrong = sender.lastCode === '000000' ? '111111' : '000000';
    await request(server)
      .post('/auth/otp/verify')
      .send({ phone: '0501112233', code: wrong })
      .expect(401);
  });

  it('runs the admin password + MFA login flow', async () => {
    const server = app.getHttpServer();

    const login = await request(server)
      .post('/auth/admin/login')
      .send({ email: adminEmail, password: adminPassword })
      .expect(200);
    expect(login.body.mfaRequired).toBe(true);
    expect(login.body.mfaEnrolled).toBe(false);
    const challengeToken = login.body.challengeToken as string;

    const enroll = await request(server)
      .post('/auth/admin/mfa/enroll')
      .send({ challengeToken })
      .expect(200);
    const secret = enroll.body.secret as string;
    expect(secret).toBeTruthy();

    const verify = await request(server)
      .post('/auth/admin/mfa/verify')
      .send({ challengeToken, code: generateTotp(secret) })
      .expect(200);
    const token = verify.body.accessToken as string;
    expect(verify.body.user.roles).toContain('admin');

    const me = await request(server)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(me.body.user.email).toBe(adminEmail);
  });

  it('rejects admin login with a wrong password', async () => {
    await request(app.getHttpServer())
      .post('/auth/admin/login')
      .send({ email: adminEmail, password: 'not-the-password' })
      .expect(401);
  });
});
