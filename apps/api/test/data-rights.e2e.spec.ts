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

describe('Data-subject rights (e2e)', () => {
  let app: INestApplication;
  const sender = new CapturingSender();
  const phone = '0503334455';
  let patientToken: string;

  const freshCode = async (): Promise<string> => {
    await request(app.getHttpServer()).post('/auth/otp/request').send({ phone }).expect(200);
    return sender.lastCode as string;
  };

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

    await request(server).post('/auth/otp/request').send({ phone }).expect(200);
    const verify = await request(server)
      .post('/auth/otp/verify')
      .send({ phone, code: sender.lastCode })
      .expect(200);
    patientToken = verify.body.accessToken as string;

    await request(server)
      .patch('/me')
      .set({ Authorization: `Bearer ${patientToken}` })
      .send({ firstName: 'Dana', lastName: 'Cohen' })
      .expect(200);
    await request(server)
      .post('/me/consents')
      .set({ Authorization: `Bearer ${patientToken}` })
      .send({ type: 'terms', status: 'granted', documentVersion: 'v1' })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  const auth = () => ({ Authorization: `Bearer ${patientToken}` });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).post('/me/export').send({ code: '000000' }).expect(401);
  });

  it('rejects export with an invalid code', async () => {
    await request(app.getHttpServer())
      .post('/me/export')
      .set(auth())
      .send({ code: '000000' })
      .expect(401);
  });

  it('exports the patient data after reauthentication', async () => {
    const code = await freshCode();
    const res = await request(app.getHttpServer())
      .post('/me/export')
      .set(auth())
      .send({ code })
      .expect(200);

    expect(res.body.profile).toMatchObject({ firstName: 'Dana', lastName: 'Cohen' });
    expect(res.body.consents.current).toHaveLength(6);
    expect(res.body.consents.history).toHaveLength(1);
    expect(Array.isArray(res.body.appointments)).toBe(true);
    // Session token hashes must never appear in an export.
    expect(JSON.stringify(res.body)).not.toContain('tokenHash');
  });

  it('previews the deletion scope', async () => {
    const res = await request(app.getHttpServer()).get('/me/deletion').set(auth()).expect(200);
    expect(res.body.irreversible).toBe(true);
    expect(res.body.retained.length).toBeGreaterThan(0);
  });

  it('deletes the account and revokes access', async () => {
    const code = await freshCode();
    const res = await request(app.getHttpServer())
      .post('/me/deletion')
      .set(auth())
      .send({ code })
      .expect(200);
    expect(res.body.status).toBe('deleted');

    // Sessions were revoked, so the token no longer authenticates.
    await request(app.getHttpServer()).get('/me').set(auth()).expect(401);
  });
});
