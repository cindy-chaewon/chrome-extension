import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app-setup.js';
import { SERVER_ENV } from './config/config.module.js';
import type { ServerEnv } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  configureApp(app);
  app.enableShutdownHooks();

  const env = app.get<ServerEnv>(SERVER_ENV);
  await app.listen(env.PORT, env.HOST);
  Logger.log(`Server listening on http://${env.HOST}:${env.PORT}`, 'Bootstrap');
  // 키 값은 출력하지 않는다. 설정 여부와 모델만 알린다.
  Logger.log(
    `Gemini ${env.GEMINI_API_KEY ? 'configured' : 'NOT configured (generation disabled)'} · model ${env.GEMINI_MODEL}`,
    'Bootstrap',
  );
}

await bootstrap();
