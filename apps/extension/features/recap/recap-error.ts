import type { RecapErrorCode, RecapErrorSource } from '@previously-on/shared';

/**
 * S-05 오류 상태와 화면 액션 (기능명세서 "오류 유형별 처리" 표).
 * 사용자 문구는 화면 마크업 단계에서 Figma 기준으로 정한다. 서버 message는 노출하지 않는다.
 */

export interface RecapError {
  code: RecapErrorCode;
  source: RecapErrorSource;
}

/** 다시 시도 · 범위 다시 선택(→ S-02) · 돌아가기(→ S-02) */
export type RecapErrorAction = 'RETRY' | 'RESELECT_RANGE' | 'GO_BACK';

/**
 * CONTEXT_CHANGED(채팅방 변경)는 S-05 오류 화면을 띄우지 않고 작업을 종료한 뒤 Toast로 알린다.
 * 그래서 액션 목록이 비어 있다.
 */
export const RECAP_ERROR_ACTIONS: Record<RecapErrorCode, readonly RecapErrorAction[]> = {
  COLLECTION_INCOMPLETE: ['RETRY', 'RESELECT_RANGE'],
  NO_MESSAGES_IN_RANGE: ['RESELECT_RANGE'],
  NO_MESSAGES: ['GO_BACK'],
  COMPLETENESS_UNKNOWN: ['RESELECT_RANGE'],
  INPUT_TOO_LARGE: ['RESELECT_RANGE'],
  NETWORK_ERROR: ['RETRY'],
  PROVIDER_TIMEOUT: ['RETRY'],
  INVALID_AI_RESPONSE: ['RETRY'],
  RATE_LIMITED: ['GO_BACK'],
  CONTENT_BLOCKED: ['GO_BACK'],
  CONTEXT_CHANGED: [],
  INVALID_REQUEST: ['RETRY'],
  INTERNAL_ERROR: ['RETRY'],
};

/** S-05 오류 화면 대신 작업 종료 + Toast로 처리하는 코드 */
export function isTerminatedByContextChange(code: RecapErrorCode): boolean {
  return code === 'CONTEXT_CHANGED';
}
