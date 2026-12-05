import { ApiError } from '@google/genai';
import { MAX_RECAP_INPUT_CHARS } from '@previously-on/shared';
import type { ServerEnv } from '../config/env.js';
import type { GeminiGenerate, GeminiGenerateInput, GeminiGenerateResult } from './gemini-api.js';
import { ClientAbortedError } from './recap-failure.js';
import { RecapRateLimiter } from './recap-rate-limiter.js';
import { RecapsService } from './recaps.service.js';
import { sampleRecapRequest, validRecapContent } from './testing/recap-test-data.js';

const env: ServerEnv = {
  HOST: '127.0.0.1',
  PORT: 3000,
  GEMINI_API_KEY: 'test-key',
  GEMINI_MODEL: 'test-model',
  GEMINI_TIMEOUT_MS: 1_000,
  RECAP_RATE_LIMIT_PER_MINUTE: 60,
};

const okResult: GeminiGenerateResult = {
  text: JSON.stringify(validRecapContent),
  finishReason: 'STOP',
  blockReason: undefined,
  usage: { promptTokens: 100, outputTokens: 50, thoughtsTokens: 10 },
};

function setup(generate: GeminiGenerate | null, overrides: Partial<ServerEnv> = {}) {
  const limiter = new RecapRateLimiter(60);
  const service = new RecapsService({ ...env, ...overrides }, generate, limiter);
  return { service, limiter };
}

/** abort 신호를 받을 때까지 끝나지 않는 가짜 Gemini */
function hangingGemini() {
  return vi.fn(
    (input: GeminiGenerateInput) =>
      new Promise<GeminiGenerateResult>((_resolve, reject) => {
        input.signal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  );
}

describe('RecapsService.generate', () => {
  afterEach(() => vi.useRealTimers());

  it('성공하면 Shared 계약에 맞는 content와 서버 생성 시각을 돌려준다', async () => {
    const generate = vi.fn(async () => okResult);
    const { service, limiter } = setup(generate);

    const response = await service.generate(sampleRecapRequest, new AbortController().signal);

    expect(response.content).toEqual(validRecapContent);
    expect(Number.isNaN(Date.parse(response.createdAt))).toBe(false);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(limiter.activeCount).toBe(0);
  });

  it('지시와 대화 데이터를 분리해 넘기고, 모델은 환경설정을 따른다', async () => {
    const generate = vi.fn(async (_input: GeminiGenerateInput) => okResult);
    const { service } = setup(generate);
    await service.generate(sampleRecapRequest, new AbortController().signal);

    const input = generate.mock.calls[0]?.[0];
    expect(input?.model).toBe('test-model');
    expect(input?.systemInstruction).not.toContain('등대');
    expect(input?.userContent).toContain('등대');
    expect(input?.userContent).toContain('<conversation>');
  });

  it('입력 글자 수가 상한을 넘으면 Gemini를 부르지 않고 INPUT_TOO_LARGE', async () => {
    const generate = vi.fn(async () => okResult);
    const { service } = setup(generate);
    const huge = {
      messages: [
        {
          blocks: [
            {
              role: 'NARRATION' as const,
              speaker: null,
              paragraphs: [
                { kind: 'ACTION' as const, text: '가'.repeat(MAX_RECAP_INPUT_CHARS + 1) },
              ],
            },
          ],
        },
      ],
    };
    await expect(service.generate(huge, new AbortController().signal)).rejects.toMatchObject({
      code: 'INPUT_TOO_LARGE',
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it('API 키가 없으면 INTERNAL_ERROR', async () => {
    const { service } = setup(null);
    await expect(
      service.generate(sampleRecapRequest, new AbortController().signal),
    ).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
  });

  it('다른 생성이 진행 중이면 RATE_LIMITED이고, 진행 중인 생성은 영향받지 않는다', async () => {
    let finish: (value: GeminiGenerateResult) => void = () => undefined;
    const generate = vi.fn(
      () => new Promise<GeminiGenerateResult>((resolve) => (finish = resolve)),
    );
    const { service, limiter } = setup(generate);

    const first = service.generate(sampleRecapRequest, new AbortController().signal);
    await expect(
      service.generate(sampleRecapRequest, new AbortController().signal),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    finish(okResult);
    await expect(first).resolves.toBeDefined();
    expect(limiter.activeCount).toBe(0);
  });

  describe('모든 종료 경로에서 동시 생성 슬롯을 해제한다', () => {
    it.each<[string, () => Promise<GeminiGenerateResult>, string]>([
      [
        'Gemini 429',
        async () => Promise.reject(new ApiError({ message: 'quota', status: 429 })),
        'RATE_LIMITED',
      ],
      [
        'Gemini 503',
        async () => Promise.reject(new ApiError({ message: 'unavailable', status: 503 })),
        'INTERNAL_ERROR',
      ],
      [
        'Gemini 504',
        async () => Promise.reject(new ApiError({ message: 'deadline', status: 504 })),
        'PROVIDER_TIMEOUT',
      ],
      [
        '네트워크 오류',
        async () => Promise.reject(new TypeError('fetch failed')),
        'INTERNAL_ERROR',
      ],
      ['차단', async () => ({ ...okResult, blockReason: 'SAFETY' }), 'CONTENT_BLOCKED'],
      [
        'MAX_TOKENS',
        async () => ({ ...okResult, finishReason: 'MAX_TOKENS' }),
        'INVALID_AI_RESPONSE',
      ],
      ['JSON 아님', async () => ({ ...okResult, text: 'not json' }), 'INVALID_AI_RESPONSE'],
      [
        'Zod 실패',
        async () => ({ ...okResult, text: '{"episodeTitle":"x"}' }),
        'INVALID_AI_RESPONSE',
      ],
    ])('%s → %s', async (_label, behavior, code) => {
      const generate = vi.fn(behavior);
      const { service, limiter } = setup(generate);

      await expect(
        service.generate(sampleRecapRequest, new AbortController().signal),
      ).rejects.toMatchObject({ code });
      expect(generate).toHaveBeenCalledTimes(1); // 자동 재시도 없음
      expect(limiter.activeCount).toBe(0);
    });

    it('시간 초과 → PROVIDER_TIMEOUT, Gemini 호출에 abort가 전달된다', async () => {
      vi.useFakeTimers();
      const generate = hangingGemini();
      const { service, limiter } = setup(generate, { GEMINI_TIMEOUT_MS: 5_000 });

      const pending = service.generate(sampleRecapRequest, new AbortController().signal);
      const assertion = expect(pending).rejects.toMatchObject({ code: 'PROVIDER_TIMEOUT' });
      await vi.advanceTimersByTimeAsync(5_000);
      await assertion;
      expect(generate.mock.calls[0]?.[0].signal.aborted).toBe(true);
      expect(limiter.activeCount).toBe(0);
      expect(vi.getTimerCount()).toBe(0); // 타이머 정리
    });

    it('클라이언트 취소 → 시간 초과와 구분되는 ClientAbortedError', async () => {
      const client = new AbortController();
      const generate = hangingGemini();
      const { service, limiter } = setup(generate);

      const pending = service.generate(sampleRecapRequest, client.signal);
      await vi.waitFor(() => expect(generate).toHaveBeenCalled());
      client.abort(new ClientAbortedError());

      await expect(pending).rejects.toBeInstanceOf(ClientAbortedError);
      expect(limiter.activeCount).toBe(0);
    });
  });

  it('정상 응답 전에 클라이언트가 끊었다면 늦게 온 결과를 쓰지 않는다', async () => {
    const client = new AbortController();
    const generate = vi.fn(async () => {
      client.abort(new ClientAbortedError()); // 응답 도착 직전에 연결 종료
      return okResult;
    });
    const { service } = setup(generate);
    await expect(service.generate(sampleRecapRequest, client.signal)).rejects.toBeInstanceOf(
      ClientAbortedError,
    );
  });
});
