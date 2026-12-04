import { describe, expect, it } from 'vitest';
import { messageTimeFromKey, parseMessageKey } from './message-id';

// 2026-12-05 사용자 콘솔 확인값: 이 키는 2026-12-04 00:40:46 KST
const KEY = 'message-MESSAGE-8203687553109-x9m2';
const NOW = Date.UTC(2026, 11, 5);

describe('message-id', () => {
  it('메시지 키를 해석한다', () => {
    expect(parseMessageKey(KEY)).toEqual({ messageId: KEY, idNumber: 8203687553109 });
    expect(parseMessageKey('first-guide')).toBeNull();
    expect(parseMessageKey('message-MESSAGE-abc-x9m2')).toBeNull();
  });

  it('ID 규칙으로 시각을 복원한다 (콘솔 확인값과 일치)', () => {
    const time = messageTimeFromKey(KEY, NOW);
    expect(time).toEqual({ status: 'OK', epochMs: 1796312446891, source: 'MESSAGE_ID_RULE' });
    if (time.status === 'OK') {
      expect(new Date(time.epochMs).toISOString()).toBe('2026-12-03T15:40:46.891Z');
    }
  });

  it('형식이나 범위가 맞지 않으면 UNAVAILABLE', () => {
    expect(messageTimeFromKey('message-USER-1-x', NOW)).toEqual({
      status: 'UNAVAILABLE',
      reason: 'ID_PARSE_FAILED',
    });
    // 2022년 이전
    expect(messageTimeFromKey('message-MESSAGE-9000000000000-abcd', NOW).status).toBe(
      'UNAVAILABLE',
    );
    // 이틀 뒤 미래
    const future = 10 ** 13 - (NOW + 2 * 24 * 60 * 60 * 1000);
    expect(messageTimeFromKey(`message-MESSAGE-${future}-abcd`, NOW)).toEqual({
      status: 'UNAVAILABLE',
      reason: 'OUT_OF_RANGE',
    });
  });
});
