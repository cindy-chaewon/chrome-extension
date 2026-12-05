import type { GenerateRecapRequest } from '@previously-on/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fullContent } from '@/mocks/recap-content';

vi.mock('./config', () => ({ API_BASE_URL: 'http://127.0.0.1:3000' }));

const { GenerateRecapError, generateRecap } = await import('./api-client');

const request: GenerateRecapRequest = {
  messages: [
    { blocks: [{ role: 'USER', speaker: null, paragraphs: [{ kind: 'UNKNOWN', text: '안녕' }] }] },
  ],
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function failure(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof GenerateRecapError) return error.recapError;
    throw error;
  }
  throw new Error('should have failed');
}

describe('generateRecap', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('요청 계약 그대로 POST하고 응답을 Shared Schema로 검증해 돌려준다', async () => {
    const fetchMock = vi.fn(async (_url: URL, _init?: RequestInit) =>
      jsonResponse(200, { content: fullContent, createdAt: '2026-12-05T00:00:00.000Z' }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await generateRecap(request);

    expect(response.content).toEqual(fullContent);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe('http://127.0.0.1:3000/api/recaps/generate');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(request);
  });

  it('서버 오류 응답의 code를 SERVER 오류로 넘긴다 (서버 message는 쓰지 않음)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(429, { code: 'RATE_LIMITED', message: 'busy' })),
    );
    expect(await failure(generateRecap(request))).toEqual({
      code: 'RATE_LIMITED',
      source: 'SERVER',
    });
  });

  it('오류 응답 형식이 아니면 INTERNAL_ERROR, 성공 응답 형식이 틀리면 INVALID_AI_RESPONSE', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Bad Gateway', { status: 502 })),
    );
    expect(await failure(generateRecap(request))).toEqual({
      code: 'INTERNAL_ERROR',
      source: 'SERVER',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(200, { content: { episodeTitle: 'x' } })),
    );
    expect(await failure(generateRecap(request))).toEqual({
      code: 'INVALID_AI_RESPONSE',
      source: 'SERVER',
    });
  });

  it('서버에 연결할 수 없으면 NETWORK_ERROR (CLIENT)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))),
    );
    expect(await failure(generateRecap(request))).toEqual({
      code: 'NETWORK_ERROR',
      source: 'CLIENT',
    });
  });

  it('사용자 취소는 오류 코드로 바꾸지 않고 abort 오류를 그대로 던진다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
          }),
      ),
    );
    const controller = new AbortController();
    const pending = generateRecap(request, controller.signal);
    controller.abort();
    await expect(pending).rejects.not.toBeInstanceOf(GenerateRecapError);
  });

  it('응답 본문을 읽는 중 시간 제한이 지나면 INVALID_AI_RESPONSE가 아니라 PROVIDER_TIMEOUT (CLIENT)', async () => {
    const timeout = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          ({
            ok: true,
            status: 200,
            json: async () => {
              timeout.abort(new DOMException('timed out', 'TimeoutError'));
              throw new DOMException('aborted', 'AbortError');
            },
          }) as unknown as Response,
      ),
    );
    try {
      expect(await failure(generateRecap(request))).toEqual({
        code: 'PROVIDER_TIMEOUT',
        source: 'CLIENT',
      });
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('입력이 상한을 넘으면 보내지 않고 INPUT_TOO_LARGE (COLLECTION)', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const huge: GenerateRecapRequest = {
      messages: [
        {
          blocks: [
            {
              role: 'NARRATION',
              speaker: null,
              paragraphs: [{ kind: 'ACTION', text: '가'.repeat(200_000) }],
            },
          ],
        },
      ],
    };
    expect(await failure(generateRecap(huge))).toEqual({
      code: 'INPUT_TOO_LARGE',
      source: 'COLLECTION',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
