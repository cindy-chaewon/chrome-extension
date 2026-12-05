import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { RecapExceptionFilter } from './common/recap-exception.filter.js';
import { ConfigModule } from './config/config.module.js';
import { HealthModule } from './health/health.module.js';
import { RecapsModule } from './recaps/recaps.module.js';

@Module({
  imports: [ConfigModule, HealthModule, RecapsModule],
  providers: [{ provide: APP_FILTER, useClass: RecapExceptionFilter }],
})
export class AppModule {}
