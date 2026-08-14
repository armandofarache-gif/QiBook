import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { OTP_SENDER, type OtpSender } from '../src/auth/otp/otp-sender';

class CapturingSender implements OtpSender {
  lastCode?: string;
  async send(_phone: string, code: string): Promise<void> {
    this.lastCode = code;
  }
}

describe('Patient profile & consents (e2e)', () => {
  let app: INestApplication;
  const sender = new CapturingSender();
  let patientToken: string;

  beforeAll(async () => {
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

    await request(server).post('/auth/otp/request').send({ phone: '0507654321' }).expect(200);
    const verify = await request(server)
      .post('/auth/otp/verify')
      .send({ phone: '0507654321', code: sender.lastCode })
      .expect(200);
    patientToken = verify.body.accessToken as string;
  });

  afterAll(async () => {
    await app.close();
  });

  const auth = () => ({ Authorization: `Bearer ${patientToken}` });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/me').expect(401);
  });

  it('starts as a pending profile', async () => {
    const res = await request(app.getHttpServer()).get('/me').set(auth()).expect(200);
    expect(res.body).toMatchObject({ phone: '+972507654321', status: 'pending_profile' });
  });

  it('completes the profile and activates the account', async () => {
    const res = await request(app.getHttpServer())
      .patch('/me')
      .set(auth())
      .send({ firstName: 'Noa', lastName: 'Levi', email: 'noa@example.com', language: 'en' })
      .expect(200);
    expect(res.body).toMatchObject({
      firstName: 'Noa',
      lastName: 'Levi',
      email: 'noa@example.com',
      language: 'en',
      status: 'active',
    });
  });

  it('rejects an unknown field on update', async () => {
    await request(app.getHttpServer()).patch('/me').set(auth()).send({ role: 'admin' }).expect(400);
  });

  it('defaults all consents to withdrawn', async () => {
    const res = await request(app.getHttpServer()).get('/me/consents').set(auth()).expect(200);
    expect(res.body).toHaveLength(6);
    expect(res.body.every((c: { status: string }) => c.status === 'withdrawn')).toBe(true);
  });

  it('records grants and a withdrawal, reflected in current state and history', async () => {
    await request(app.getHttpServer())
      .post('/me/consents')
      .set(auth())
      .send({ type: 'terms', status: 'granted', documentVersion: 'v1' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/me/consents')
      .set(auth())
      .send({ type: 'marketing', status: 'granted' })
      .expect(201);
    const withdrawn = await request(app.getHttpServer())
      .post('/me/consents')
      .set(auth())
      .send({ type: 'marketing', status: 'withdrawn' })
      .expect(201);

    const marketing = withdrawn.body.find((c: { type: string }) => c.type === 'marketing');
    const terms = withdrawn.body.find((c: { type: string }) => c.type === 'terms');
    expect(marketing.status).toBe('withdrawn');
    expect(terms).toMatchObject({ status: 'granted', documentVersion: 'v1' });

    const history = await request(app.getHttpServer())
      .get('/me/consents/history')
      .set(auth())
      .expect(200);
    expect(history.body).toHaveLength(3);
    expect(history.body[0].type).toBe('marketing');
    expect(history.body[0].status).toBe('withdrawn');
  });

  it('rejects an invalid consent type', async () => {
    await request(app.getHttpServer())
      .post('/me/consents')
      .set(auth())
      .send({ type: 'unknown', status: 'granted' })
      .expect(400);
  });
});
