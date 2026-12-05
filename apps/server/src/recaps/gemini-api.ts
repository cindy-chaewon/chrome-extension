import { GoogleGenAI, ThinkingLevel } from '@google/genai';

/**
 * Gemini 호출 (공식 @google/genai SDK). Nest DI와 분리한 순수 모듈이라 평가 스크립트도 같은 호출을 쓴다.
 *
 * - 재시도 없음: SDK의 HTTP 재시도를 `attempts: 1`(최초 요청 포함 1회)로 명시한다.
 *   3.7.0은 retryOptions가 없으면 재시도하지 않지만, 기본값이 바뀌어도 호출이 한 번만 일어나도록 고정한다.
 * - 중단: `abortSignal`로 SDK 요청과 결과 반영을 멈춘다. 이미 보낸 요청의 제공자 쪽 연산·비용이 멈춘다는 보장은 아니다.
 * - 모델에 도구·검색을 주지 않고, 기본 안전 설정을 바꾸지 않는다.
 */

/** 생성 설정 (잠정값: Phase 04 실측 후 DECISIONS D-28에서 확정) */
export const GEMINI_GENERATION_SETTINGS = {
  /**
   * 출력 토큰 상한. thinking 모델은 생각 토큰도 이 예산을 함께 쓴다.
   * 너무 낮으면 정상 응답도 MAX_TOKENS로 잘린다(잘린 응답은 실패로 처리).
   */
  maxOutputTokens: 8_192,
  /** gemini-3.8-flash는 minimal을 지원하지 않는다. 지난 이야기 재구성에는 low로 시간·토큰을 줄인다. */
  thinkingLevel: ThinkingLevel.LOW,
} as const;

export interface GeminiGenerateInput {
  model: string;
  systemInstruction: string;
  userContent: string;
  responseJsonSchema: unknown;
  signal: AbortSignal;
}

/** SDK 응답에서 판정에 필요한 값만 꺼낸 결과 (원문은 담지 않는다) */
export interface GeminiGenerateResult {
  /** 생각(thought)을 뺀 응답 텍스트 */
  text: string | undefined;
  finishReason: string | undefined;
  blockReason: string | undefined;
  usage: { promptTokens?: number; outputTokens?: number; thoughtsTokens?: number };
}

export interface GeminiApiOptions {
  apiKey: string;
  /** 테스트에서 네트워크 호출 횟수를 확인하기 위한 fetch 교체 */
  fetch?: typeof fetch;
}

export function createGeminiApi(options: GeminiApiOptions) {
  const ai = new GoogleGenAI({
    apiKey: options.apiKey,
    httpOptions: {
      retryOptions: { attempts: 1 },
      ...(options.fetch ? { fetch: options.fetch } : {}),
    },
  });

  return async function generate(input: GeminiGenerateInput): Promise<GeminiGenerateResult> {
    const response = await ai.models.generateContent({
      model: input.model,
      contents: [{ role: 'user', parts: [{ text: input.userContent }] }],
      config: {
        systemInstruction: input.systemInstruction,
        responseMimeType: 'application/json',
        responseJsonSchema: input.responseJsonSchema,
        maxOutputTokens: GEMINI_GENERATION_SETTINGS.maxOutputTokens,
        thinkingConfig: { thinkingLevel: GEMINI_GENERATION_SETTINGS.thinkingLevel },
        abortSignal: input.signal,
      },
    });
    const candidate = response.candidates?.[0];
    return {
      text: response.text,
      finishReason: candidate?.finishReason,
      blockReason: response.promptFeedback?.blockReason,
      usage: {
        promptTokens: response.usageMetadata?.promptTokenCount,
        outputTokens: response.usageMetadata?.candidatesTokenCount,
        thoughtsTokens: response.usageMetadata?.thoughtsTokenCount,
      },
    };
  };
}

export type GeminiGenerate = ReturnType<typeof createGeminiApi>;
