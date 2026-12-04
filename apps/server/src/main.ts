import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { loadServerEnv } from './config/env.js';

async function bootstrap() {
  const env = loadServerEnv();
  const app = await NestFactory.create(AppModule);

  // CORS는 활성화하지 않는다: Extension은 manifest host_permissions로 요청하므로 CORS 헤더가 필요 없다.
  app.enableShutdownHooks();

  await app.listen(env.PORT, env.HOST);
  Logger.log(`Server listening on http://${env.HOST}:${env.PORT}`, 'Bootstrap');
}

await bootstrap();
