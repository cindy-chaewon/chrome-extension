import type { RecapErrorCode } from '@previously-on/shared';

/**
 * 생성 실패. 전역 필터가 `{ code, message }`(RecapErrorResponseSchema)와 HTTP 상태로 바꾼다.
 * message는 디버깅용 짧은 설명이다. 대화 원문·생성 결과·API 키를 넣지 않는다.
 */
export class RecapFailure extends Error {
  constructor(
    readonly code: RecapErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'RecapFailure';
  }
}

/** 오류 코드별 HTTP 상태 */
export const RECAP_FAILURE_STATUS: Partial<Record<RecapErrorCode, number>> = {
  INVALID_REQUEST: 400,
  INPUT_TOO_LARGE: 413,
  CONTENT_BLOCKED: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  INVALID_AI_RESPONSE: 502,
  PROVIDER_TIMEOUT: 504,
};

/**
 * 클라이언트가 응답을 기다리지 않고 연결을 끊었을 때의 중단 사유.
 * 응답을 받을 곳이 없으므로 로그에만 남긴다.
 */
export class ClientAbortedError extends Error {
  constructor() {
    super('Client closed the connection before the response was sent');
    this.name = 'ClientAbortedError';
  }
}
