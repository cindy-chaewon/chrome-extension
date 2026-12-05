import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { MAX_RECAP_INPUT_CHARS, RecapErrorResponseSchema } from '@previously-on/shared';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app-setup.js';
import { SERVER_ENV } from '../src/config/config.module.js';
import type { ServerEnv } from '../src/config/env.js';
import type { GeminiGenerateInput, GeminiGenerateResult } from '../src/recaps/gemini-api.js';
import { RecapRateLimiter } from '../src/recaps/recap-rate-limiter.js';
import { GEMINI_GENERATE } from '../src/recaps/recaps.service.js';
import { sampleRecapRequest, validRecapContent } from '../src/recaps/testing/recap-test-data.js';

/** 실제 Gemini는 호출하지 않는다: GEMINI_GENERATE를 테스트마다 바꿀 수 있는 가짜로 교체한다. */
const env: ServerEnv = {
  HOST: '127.0.0.1',
  PORT: 0,
  GEMINI_API_KEY: 'test-key',
  GEMINI_MODEL: 'test-model',
  GEMINI_TIMEOUT_MS: 5_000,
  RECAP_RATE_LIMIT_PER_MINUTE: 60,
};

const okResult: GeminiGenerateResult = {
  text: JSON.stringify(validRecapContent),
  finishReason: 'STOP',
  blockReason: undefined,
  usage: {},
};

const PATH = '/api/recaps/generate';

describe('POST /api/recaps/generate (e2e)', () => {
  let app: NestExpressApplication;
  let limiter: RecapRateLimiter;
  let gemini: ReturnType<
    typeof vi.fn<(input: GeminiGenerateInput) => Promise<GeminiGenerateResult>>
  >;

  beforeEach(async () => {
    gemini = vi.fn(async () => okResult);
    limiter = new RecapRateLimiter(60);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SERVER_ENV)
      .useValue(env)
      .overrideProvider(GEMINI_GENERATE)
      .useValue((input: GeminiGenerateInput) => gemini(input))
      .overrideProvider(RecapRateLimiter)
      .useValue(limiter)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      bodyParser: false,
      logger: false,
    });
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  function expectErrorBody(body: unknown, code: string) {
    const parsed = RecapErrorResponseSchema.parse(body);
    expect(parsed.code).toBe(code);
    expect(Object.keys(body as object).sort()).toEqual(['code', 'message']);
  }

  it('200: Shared 계약 그대로 content와 createdAt만 돌려준다', async () => {
    const response = await request(app.getHttpServer())
      .post(PATH)
      .send(sampleRecapRequest)
      .expect(200);
    expect(Object.keys(response.body).sort()).toEqual(['content', 'createdAt']);
    expect(response.body.content).toEqual(validRecapContent);
    expect(gemini).toHaveBeenCalledTimes(1);
  });

  it('400 INVALID_REQUEST: 추가 키(roomId)나 빈 대화는 거부하고 Gemini를 부르지 않는다', async () => {
    const withRoom = await request(app.getHttpServer())
      .post(PATH)
      .send({ ...sampleRecapRequest, roomId: 'room-1' })
      .expect(400);
    expectErrorBody(withRoom.body, 'INVALID_REQUEST');
    const empty = await request(app.getHttpServer()).post(PATH).send({ messages: [] }).expect(400);
    expectErrorBody(empty.body, 'INVALID_REQUEST');
    expect(gemini).not.toHaveBeenCalled();
  });

  it('400 INVALID_REQUEST: Controller에 들어오기 전의 잘못된 JSON도 공통 오류 형식', async () => {
    const response = await request(app.getHttpServer())
      .post(PATH)
      .set('Content-Type', 'application/json')
      .send('{"messages": [')
      .expect(400);
    expectErrorBody(response.body, 'INVALID_REQUEST');
    expect(JSON.stringify(response.body)).not.toContain('messages');
  });

  it('413 INPUT_TOO_LARGE: body 한도(1MB) 초과도 Controller 전에 공통 오류 형식', async () => {
    const big = JSON.stringify({ messages: [], padding: 'x'.repeat(1_100_000) });
    const response = await request(app.getHttpServer())
      .post(PATH)
      .set('Content-Type', 'application/json')
      .send(big)
      .expect(413);
    expectErrorBody(response.body, 'INPUT_TOO_LARGE');
  });

  it('413 INPUT_TOO_LARGE: body 한도 안이어도 대화 글자 수 상한을 넘으면 거부', async () => {
    const response = await request(app.getHttpServer())
      .post(PATH)
      .send({
        messages: [
          {
            blocks: [
              {
                role: 'NARRATION',
                speaker: null,
                paragraphs: [{ kind: 'ACTION', text: 'a'.repeat(MAX_RECAP_INPUT_CHARS + 1) }],
              },
            ],
          },
        ],
      })
      .expect(413);
    expectErrorBody(response.body, 'INPUT_TOO_LARGE');
    expect(gemini).not.toHaveBeenCalled();
  });

  it('오류 응답에 입력 대화나 AI 응답 본문을 담지 않는다', async () => {
    gemini.mockResolvedValueOnce({ ...okResult, text: '{"episodeTitle":"비밀 제목"}' });
    const response = await request(app.getHttpServer())
      .post(PATH)
      .send(sampleRecapRequest)
      .expect(502);
    expectErrorBody(response.body, 'INVALID_AI_RESPONSE');
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('비밀 제목');
    expect(serialized).not.toContain('등대');
  });

  it.each([
    [{ ...okResult, blockReason: 'SAFETY' }, 422, 'CONTENT_BLOCKED'],
    [{ ...okResult, finishReason: 'MAX_TOKENS' }, 502, 'INVALID_AI_RESPONSE'],
  ] as const)('Gemini 결과 판정 → HTTP 상태와 코드', async (result, status, code) => {
    gemini.mockResolvedValueOnce(result);
    const response = await request(app.getHttpServer())
      .post(PATH)
      .send(sampleRecapRequest)
      .expect(status);
    expectErrorBody(response.body, code);
  });

  it('429 RATE_LIMITED: 생성이 진행 중이면 다음 요청을 거부한다', async () => {
    let finish: (value: GeminiGenerateResult) => void = () => undefined;
    gemini.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const server = app.getHttpServer();
    const first = request(server).post(PATH).send(sampleRecapRequest);
    const firstDone = first.then((res) => res);
    await vi.waitFor(() => expect(gemini).toHaveBeenCalledTimes(1));

    const second = await request(server).post(PATH).send(sampleRecapRequest).expect(429);
    expectErrorBody(second.body, 'RATE_LIMITED');

    finish(okResult);
    expect((await firstDone).status).toBe(200);
    expect(limiter.activeCount).toBe(0);
  });

  it('정상 요청: 응답이 늦어도(요청 body를 다 읽은 뒤) 서버가 스스로 중단하지 않는다', async () => {
    let receivedSignal: AbortSignal | undefined;
    gemini.mockImplementationOnce(async (input) => {
      receivedSignal = input.signal;
      await new Promise((resolve) => setTimeout(resolve, 300));
      return okResult;
    });
    await request(app.getHttpServer()).post(PATH).send(sampleRecapRequest).expect(200);
    expect(receivedSignal?.aborted).toBe(false);
  });

  it('클라이언트 취소: 응답 전에 연결을 끊으면 Gemini 호출에 abort가 전달되고 슬롯이 풀린다', async () => {
    let receivedSignal: AbortSignal | undefined;
    gemini.mockImplementationOnce(
      (input) =>
        new Promise((_resolve, reject) => {
          receivedSignal = input.signal;
          input.signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;

    const client = new AbortController();
    const pending = fetch(`http://127.0.0.1:${port}${PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sampleRecapRequest),
      signal: client.signal,
    }).catch((error: unknown) => error);
    await vi.waitFor(() => expect(gemini).toHaveBeenCalledTimes(1));
    client.abort();
    await pending;

    await vi.waitFor(() => expect(receivedSignal?.aborted).toBe(true));
    await vi.waitFor(() => expect(limiter.activeCount).toBe(0));
  });

  it('CORS 헤더를 보내지 않는다 (Extension은 host_permissions 사용)', async () => {
    const response = await request(app.getHttpServer())
      .post(PATH)
      .set('Origin', 'https://example.com')
      .send(sampleRecapRequest);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
