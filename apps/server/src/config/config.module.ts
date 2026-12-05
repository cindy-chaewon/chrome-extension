import { Global, Module } from '@nestjs/common';
import { loadServerEnv } from './env.js';

/** 검증된 서버 환경변수를 DI로 주입하는 토큰. 테스트에서는 overrideProvider로 바꾼다. */
export const SERVER_ENV = Symbol('SERVER_ENV');

@Global()
@Module({
  providers: [{ provide: SERVER_ENV, useFactory: loadServerEnv }],
  exports: [SERVER_ENV],
})
export class ConfigModule {}
