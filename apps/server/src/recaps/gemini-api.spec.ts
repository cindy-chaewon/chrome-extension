import { createGeminiApi } from './gemini-api.js';
import { RECAP_GEMINI_RESPONSE_SCHEMA } from './gemini-response-schema.js';

/**
 * 실제 @google/genai SDK를 쓰되 fetch를 가로채 네트워크로 나가지 않게 한다.
 * SDK 내부 재시도는 가짜 client로는 보이지 않으므로, 실제 네트워크 호출 횟수(fetch 호출 수)로 확인한다.
 */
function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const okBody = {
  candidates: [
    { content: { role: 'model', parts: [{ text: '{"a":1}' }] }, finishReason: 'STOP', index: 0 },
  ],
  usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 80, thoughtsTokenCount: 30 },
};

function input(signal = new AbortController().signal) {
  return {
    model: 'test-model',
    systemInstruction: 'SYSTEM RULES',
    userContent: 'CONVERSATION DATA',
    responseJsonSchema: RECAP_GEMINI_RESPONSE_SCHEMA,
    signal,
  };
}

describe('createGeminiApi (실제 SDK + 가로챈 fetch)', () => {
  it('성공 응답에서 텍스트·종료 사유·토큰 사용량만 꺼낸다', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, okBody));
    const generate = createGeminiApi({ apiKey: 'test-key', fetch: fetchMock });

    const result = await generate(input());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      text: '{"a":1}',
      finishReason: 'STOP',
      blockReason: undefined,
      usage: { promptTokens: 120, outputTokens: 80, thoughtsTokens: 30 },
    });
  });

  it('지시와 대화를 분리해 보내고, JSON 응답 Schema·thinking을 설정하며 도구는 주지 않는다', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      jsonResponse(200, okBody),
    );
    const generate = createGeminiApi({ apiKey: 'test-key', fetch: fetchMock });
    await generate(input());

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toContain('models/test-model:generateContent');
    const body = JSON.parse(String(init?.body));
    expect(body.systemInstruction.parts[0].text).toBe('SYSTEM RULES');
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: 'CONVERSATION DATA' }] }]);
    expect(JSON.stringify(body.contents)).not.toContain('SYSTEM RULES');
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseJsonSchema).toEqual(RECAP_GEMINI_RESPONSE_SCHEMA);
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'LOW' });
    expect(body.generationConfig.maxOutputTokens).toBeGreaterThan(0);
    expect(body.tools).toBeUndefined();
  });

  it.each([429, 500, 503])(
    '%i 응답이어도 재시도하지 않는다 (네트워크 호출 1번)',
    async (status) => {
      const fetchMock = vi.fn(async () =>
        jsonResponse(status, { error: { code: status, message: 'fail', status: 'UNAVAILABLE' } }),
      );
      const generate = createGeminiApi({ apiKey: 'test-key', fetch: fetchMock });

      await expect(generate(input())).rejects.toMatchObject({ status });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it('abort 신호를 fetch까지 전달한다', async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const generate = createGeminiApi({ apiKey: 'test-key', fetch: fetchMock });

    const pending = generate(input(controller.signal));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    controller.abort(new Error('client closed'));

    await expect(pending).rejects.toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
