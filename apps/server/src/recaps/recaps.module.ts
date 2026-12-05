import { Module } from '@nestjs/common';
import { SERVER_ENV } from '../config/config.module.js';
import type { ServerEnv } from '../config/env.js';
import { createGeminiApi } from './gemini-api.js';
import { RecapRateLimiter } from './recap-rate-limiter.js';
import { RecapsController } from './recaps.controller.js';
import { GEMINI_GENERATE, RecapsService } from './recaps.service.js';

@Module({
  controllers: [RecapsController],
  providers: [
    RecapsService,
    {
      provide: GEMINI_GENERATE,
      // 키가 없으면 SDK를 만들지 않는다. 생성 요청만 INTERNAL_ERROR로 답한다.
      useFactory: (env: ServerEnv) =>
        env.GEMINI_API_KEY ? createGeminiApi({ apiKey: env.GEMINI_API_KEY }) : null,
      inject: [SERVER_ENV],
    },
    {
      provide: RecapRateLimiter,
      useFactory: (env: ServerEnv) => new RecapRateLimiter(env.RECAP_RATE_LIMIT_PER_MINUTE),
      inject: [SERVER_ENV],
    },
  ],
})
export class RecapsModule {}
