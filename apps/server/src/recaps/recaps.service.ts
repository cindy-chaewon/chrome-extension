import { ApiError } from '@google/genai';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  countRecapInputChars,
  type GenerateRecapRequest,
  type GenerateRecapResponse,
  GenerateRecapResponseSchema,
  MAX_RECAP_INPUT_CHARS,
} from '@previously-on/shared';
import { SERVER_ENV } from '../config/config.module.js';
import type { ServerEnv } from '../config/env.js';
import type { GeminiGenerate, GeminiGenerateResult } from './gemini-api.js';
import { RECAP_GEMINI_RESPONSE_SCHEMA } from './gemini-response-schema.js';
import { ClientAbortedError, RecapFailure } from './recap-failure.js';
import { buildRecapUserContent, RECAP_SYSTEM_INSTRUCTION } from './recap-prompt.js';
import { RecapRateLimiter } from './recap-rate-limiter.js';
import { interpretGeminiResult } from './recap-result.js';

/** Gemini 호출 함수 DI 토큰. API 키가 없으면 null. 테스트에서는 가짜 함수로 바꾼다. */
export const GEMINI_GENERATE = Symbol('GEMINI_GENERATE');

class ProviderTimeoutError extends Error {
  constructor() {
    super('Gemini call timed out');
    this.name = 'ProviderTimeoutError';
  }
}

/**
 * 지난 이야기 생성: 입력 상한 → 요청량 → Gemini 호출 → 응답 판정(종료 사유·JSON·Zod) → 응답 계약 검증.
 * 자동 재시도는 하지 않는다. 대화 원문과 생성 결과는 저장하거나 로그로 남기지 않는다.
 */
@Injectable()
export class RecapsService {
  private readonly logger = new Logger('Recaps');

  constructor(
    @Inject(SERVER_ENV) private readonly env: ServerEnv,
    @Inject(GEMINI_GENERATE) private readonly generateWithGemini: GeminiGenerate | null,
    // RecapRateLimiter는 DI가 런타임에 주입한다 (값 import 필요: `import type` 금지).
    private readonly rateLimiter: RecapRateLimiter,
  ) {}

  /**
   * @param clientSignal 클라이언트가 응답 전에 연결을 끊으면 abort된다(Controller가 연결).
   */
  async generate(
    request: GenerateRecapRequest,
    clientSignal: AbortSignal,
  ): Promise<GenerateRecapResponse> {
    const startedAt = Date.now();
    const chars = countRecapInputChars(request);
    const stats = `messages=${request.messages.length} chars=${chars}`;

    if (chars > MAX_RECAP_INPUT_CHARS) {
      this.logger.log(`generate INPUT_TOO_LARGE ${stats}`);
      throw new RecapFailure(
        'INPUT_TOO_LARGE',
        `Input exceeds ${MAX_RECAP_INPUT_CHARS} characters`,
      );
    }
    if (!this.generateWithGemini) {
      this.logger.warn('generate INTERNAL_ERROR: GEMINI_API_KEY is not configured');
      throw new RecapFailure('INTERNAL_ERROR', 'Gemini API key is not configured');
    }

    const release = this.rateLimiter.acquire(); // 넘으면 RATE_LIMITED (슬롯을 잡지 않음)

    // 시간 초과와 클라이언트 취소를 구분하기 위해 각각의 사유를 남긴다. 타이머·리스너는 finally에서 정리한다.
    const timeoutController = new AbortController();
    const timer = setTimeout(
      () => timeoutController.abort(new ProviderTimeoutError()),
      this.env.GEMINI_TIMEOUT_MS,
    );
    const signal = AbortSignal.any([clientSignal, timeoutController.signal]);

    let outcome = 'OK';
    let usage: GeminiGenerateResult['usage'] | undefined;
    try {
      const result = await this.generateWithGemini({
        model: this.env.GEMINI_MODEL,
        systemInstruction: RECAP_SYSTEM_INSTRUCTION,
        userContent: buildRecapUserContent(request),
        responseJsonSchema: RECAP_GEMINI_RESPONSE_SCHEMA,
        signal,
      });
      usage = result.usage;
      // 응답이 늦게 도착했어도 이미 중단된 요청이면 결과를 쓰지 않는다.
      throwIfAborted(clientSignal, timeoutController.signal);
      const content = interpretGeminiResult(result);
      return GenerateRecapResponseSchema.parse({ content, createdAt: new Date().toISOString() });
    } catch (error) {
      const failure = toFailure(error, clientSignal, timeoutController.signal);
      outcome = failure instanceof RecapFailure ? failure.code : 'CLIENT_ABORTED';
      throw failure;
    } finally {
      clearTimeout(timer);
      release();
      const tokens = usage
        ? ` tokens(in=${usage.promptTokens ?? '?'} out=${usage.outputTokens ?? '?'} thoughts=${usage.thoughtsTokens ?? 0})`
        : '';
      this.logger.log(`generate ${outcome} ${Date.now() - startedAt}ms ${stats}${tokens}`);
    }
  }
}

function throwIfAborted(clientSignal: AbortSignal, timeoutSignal: AbortSignal): void {
  if (clientSignal.aborted) throw new ClientAbortedError();
  if (timeoutSignal.aborted) throw new ProviderTimeoutError();
}

/** 어떤 이유로 끝났는지 구분해 RecapFailure(또는 클라이언트 취소)로 바꾼다 */
function toFailure(
  error: unknown,
  clientSignal: AbortSignal,
  timeoutSignal: AbortSignal,
): RecapFailure | ClientAbortedError {
  if (error instanceof RecapFailure || error instanceof ClientAbortedError) return error;
  // 중단 사유는 오류 종류보다 신호 상태로 판단한다(SDK가 AbortError로 감싸 던진다).
  if (clientSignal.aborted) return new ClientAbortedError();
  if (timeoutSignal.aborted || error instanceof ProviderTimeoutError) {
    return new RecapFailure('PROVIDER_TIMEOUT', 'Gemini call timed out');
  }
  if (error instanceof ApiError) {
    if (error.status === 429) return new RecapFailure('RATE_LIMITED', 'Gemini rate limit (429)');
    if (error.status === 504) return new RecapFailure('PROVIDER_TIMEOUT', 'Gemini timeout (504)');
    return new RecapFailure('INTERNAL_ERROR', `Gemini API error (${error.status})`);
  }
  return new RecapFailure('INTERNAL_ERROR', 'Gemini call failed');
}
