import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

describe('GET /health (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('responds 200 with exactly the health contract (no extra fields)', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toStrictEqual({ status: 'ok', service: 'previously-on-server' });
  });

  it('does not send CORS headers (Extension uses host_permissions instead)', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'https://example.com');
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
