import { type HealthResponse, HealthResponseSchema } from '@previously-on/shared';
import { API_BASE_URL } from './config';

const DEFAULT_TIMEOUT_MS = 5_000;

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
