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

describe('Legal documents (e2e)', () => {
  let app: INestApplication;
  const sender = new CapturingSender();
  const adminEmail = 'admin.legal.e2e@clinic.example';
  const adminPassword = 'e2e-legal-admin-secret-42';
  let adminToken: string;
  let patientToken: string;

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

    patientToken = await patientLogin('0508880001');
  });

  afterAll(async () => {
    delete process.env.ADMIN_SEED_EMAIL;
    delete process.env.ADMIN_SEED_PASSWORD;
    await app.close();
  });

  it('serves published Hebrew terms publicly and stamps them on consent', async () => {
    const server = app.getHttpServer();

    const draft = await request(server)
      .post('/admin/legal/documents')
      .set(auth(adminToken))
      .send({ type: 'terms', version: '1.0', title: 'תנאי שימוש', body: 'ברוכים הבאים' })
      .expect(201);
    expect(draft.body).toMatchObject({ locale: 'he', status: 'draft' });

    // Not published yet -> public read is 404.
    await request(server).get('/legal/documents/terms').expect(404);

    const published = await request(server)
      .post(`/admin/legal/documents/${draft.body.id}/publish`)
      .set(auth(adminToken))
      .expect(200);
    expect(published.body.status).toBe('published');

    // Public, no auth required.
    const current = await request(server).get('/legal/documents/terms').expect(200);
    expect(current.body).toMatchObject({ version: '1.0', locale: 'he' });

    const list = await request(server).get('/legal/documents').expect(200);
    expect(list.body).toHaveLength(1);

    // Granting terms without an explicit version stamps the current one.
    const consent = await request(server)
      .post('/me/consents')
      .set(auth(patientToken))
      .send({ type: 'terms', status: 'granted' })
      .expect(201);
    const terms = (consent.body as Array<{ type: string; documentVersion?: string }>).find(
      (c) => c.type === 'terms',
    );
    expect(terms?.documentVersion).toBe('1.0');
  });

  it('rejects anonymous admin writes', async () => {
    const server = app.getHttpServer();
    await request(server)
      .post('/admin/legal/documents')
      .send({ type: 'privacy_policy', version: '1.0', title: 'x', body: 'y' })
      .expect(401);
  });
});
