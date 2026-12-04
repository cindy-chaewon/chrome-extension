import { RECAP_ERROR_CODES } from '@previously-on/shared';
import { describe, expect, it } from 'vitest';
import { isTerminatedByContextChange, RECAP_ERROR_ACTIONS } from './recap-error';

describe('RECAP_ERROR_ACTIONS (기능명세서 오류 유형별 처리)', () => {
  it.each([
    ['COLLECTION_INCOMPLETE', ['RETRY', 'RESELECT_RANGE']],
    ['NO_MESSAGES_IN_RANGE', ['RESELECT_RANGE']],
    ['NO_MESSAGES', ['GO_BACK']],
    ['COMPLETENESS_UNKNOWN', ['RESELECT_RANGE']],
    ['INPUT_TOO_LARGE', ['RESELECT_RANGE']],
    ['NETWORK_ERROR', ['RETRY']],
    ['PROVIDER_TIMEOUT', ['RETRY']],
    ['INVALID_AI_RESPONSE', ['RETRY']],
    ['RATE_LIMITED', ['GO_BACK']],
    ['CONTENT_BLOCKED', ['GO_BACK']],
    ['CONTEXT_CHANGED', []],
    ['INVALID_REQUEST', ['RETRY']],
    ['INTERNAL_ERROR', ['RETRY']],
  ] as const)('%s → %j', (code, actions) => {
    expect(RECAP_ERROR_ACTIONS[code]).toEqual(actions);
  });

  it('CONTEXT_CHANGED만 오류 화면 대신 작업 종료로 처리한다', () => {
    expect(RECAP_ERROR_CODES.filter(isTerminatedByContextChange)).toEqual(['CONTEXT_CHANGED']);
    for (const code of RECAP_ERROR_CODES) {
      if (code !== 'CONTEXT_CHANGED') expect(RECAP_ERROR_ACTIONS[code].length).toBeGreaterThan(0);
    }
  });
});
