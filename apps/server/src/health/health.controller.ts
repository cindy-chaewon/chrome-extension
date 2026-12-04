import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@previously-on/shared';
import { HealthService } from './health.service.js';

@Controller('health')
export class HealthController {
  // HealthService는 NestJS DI가 런타임에 주입한다 (값 import 필요: `import type` 금지).
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth(): HealthResponse {
    return this.healthService.getHealth();
  }
}
