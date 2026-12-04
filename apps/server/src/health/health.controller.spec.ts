import { Test } from '@nestjs/testing';
import { HealthResponseSchema } from '@previously-on/shared';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [HealthService],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('injects HealthService through NestJS DI', () => {
    // 데코레이터 메타데이터가 없으면 주입이 실패해 healthService가 undefined가 된다.
    expect(() => controller.getHealth()).not.toThrow();
  });

  it('returns the shared health contract', () => {
    const body = controller.getHealth();
    expect(body).toEqual({ status: 'ok', service: 'previously-on-server' });
    expect(HealthResponseSchema.safeParse(body).success).toBe(true);
  });

  it('uses the injected service', () => {
    const spy = vi.spyOn(HealthService.prototype, 'getHealth');
    controller.getHealth();
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});
