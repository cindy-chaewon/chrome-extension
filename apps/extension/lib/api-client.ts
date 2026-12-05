import {
  countRecapInputChars,
  type GenerateRecapRequest,
  type GenerateRecapResponse,
  GenerateRecapResponseSchema,
  type HealthResponse,
  HealthResponseSchema,
  MAX_RECAP_INPUT_CHARS,
  RecapErrorResponseSchema,
} from '@previously-on/shared';
import type { RecapError } from '@/features/recap/recap-error';
import { API_BASE_URL } from './config';

const DEFAULT_TIMEOUT_MS = 5_000;
/** 생성 요청 시간 제한. 서버의 Gemini 시간 제한(기본 120초)보다 길게 두어 서버가 먼저 PROVIDER_TIMEOUT으로 답하게 한다. */
const GENERATE_TIMEOUT_MS = 150_000;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** 서버 상태 확인. 응답은 Shared Schema로 런타임 검증한다. */
export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const timeout = AbortSignal.timeout(DEFAULT_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(new URL('/health', API_BASE_URL), {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError('서버 응답 시간이 초과되었습니다.');
    }
    throw new ApiError('서버에 연결할 수 없습니다. 서버 실행 여부를 확인하세요.');
  }

  if (!response.ok) {
    throw new ApiError(`서버가 ${response.status} 상태를 반환했습니다.`, response.status);
  }

  const result = HealthResponseSchema.safeParse(await response.json());
  if (!result.success) {
    throw new ApiError('서버 응답 형식이 올바르지 않습니다.');
  }
  return result.data;
}

/** 지난 이야기 생성 실패. 화면은 `recapError.code`로 S-05 문구·액션을 정하고, 서버 message는 보여 주지 않는다. */
export class GenerateRecapError extends Error {
  constructor(readonly recapError: RecapError) {
    super(`Recap generation failed: ${recapError.code}`);
    this.name = 'GenerateRecapError';
  }
}

/**
 * 지난 이야기 생성 (POST /api/recaps/generate). 자동 재시도하지 않는다.
 * - 보내기 전에 서버와 같은 기준(MAX_RECAP_INPUT_CHARS)으로 입력량을 확인한다.
 * - `signal`로 취소하면 abort 오류를 그대로 던진다. 호출한 쪽은 결과를 버린다(오류 화면 아님).
 *   취소는 결과 반영을 멈출 뿐, 이미 보낸 요청의 서버·Gemini 처리가 즉시 멈춘다는 보장은 아니다.
 */
export async function generateRecap(
  request: GenerateRecapRequest,
  signal?: AbortSignal,
): Promise<GenerateRecapResponse> {
  if (countRecapInputChars(request) > MAX_RECAP_INPUT_CHARS) {
    throw new GenerateRecapError({ code: 'INPUT_TOO_LARGE', source: 'COLLECTION' });
  }

  const timeout = AbortSignal.timeout(GENERATE_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(new URL('/api/recaps/generate', API_BASE_URL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timeout.aborted) {
      throw new GenerateRecapError({ code: 'PROVIDER_TIMEOUT', source: 'CLIENT' });
    }
    throw new GenerateRecapError({ code: 'NETWORK_ERROR', source: 'CLIENT' });
  }

  const body: unknown = await response.json().catch(() => undefined);
  // 본문을 읽는 도중 취소되거나 시간이 다 되면, 응답 형식 오류가 아니라 취소·시간 초과로 본다
  if (signal?.aborted) throw signal.reason;
  if (timeout.aborted) {
    throw new GenerateRecapError({ code: 'PROVIDER_TIMEOUT', source: 'CLIENT' });
  }
  if (!response.ok) {
    const parsed = RecapErrorResponseSchema.safeParse(body);
    throw new GenerateRecapError({
      code: parsed.success ? parsed.data.code : 'INTERNAL_ERROR',
      source: 'SERVER',
    });
  }

  const parsed = GenerateRecapResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new GenerateRecapError({ code: 'INVALID_AI_RESPONSE', source: 'SERVER' });
  }
  return parsed.data;
}
