import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [HealthService],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('reports an ok liveness status with expected fields', () => {
    const result = controller.getLive();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('qibook-api');
    expect(typeof result.timestamp).toBe('string');
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('reports an ok readiness status', () => {
    expect(controller.getReady().status).toBe('ok');
    expect(controller.getHealth().status).toBe('ok');
  });
});
