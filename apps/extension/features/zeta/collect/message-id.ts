/**
 * 제타 메시지 행 `data-key="message-MESSAGE-{N}-{suffix}"` 해석 (기술 문서 §2).
 * 시각은 `epochMs = 10^13 - N` 규칙으로 복원한다. 공식 보장이 없는 관찰 규칙이라
 * 형식과 값 범위를 검증하고, 맞지 않으면 UNAVAILABLE로 둔다(날짜로 범위를 판정하지 않는다).
 */

const MESSAGE_KEY_PATTERN = /^message-MESSAGE-(\d{10,16})-([A-Za-z0-9]+)$/;
const ID_TIME_BASE = 10 ** 13;
/** 이보다 이른 시각은 규칙이 어긋난 것으로 본다 */
const EARLIEST_VALID_MS = Date.UTC(2022, 0, 1);
/** 기기 시계 오차를 감안해 하루까지는 미래를 허용한다 */
const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;

export type MessageTime =
  | { status: 'OK'; epochMs: number; source: 'MESSAGE_ID_RULE' }
  | { status: 'UNAVAILABLE'; reason: 'ID_PARSE_FAILED' | 'OUT_OF_RANGE' };

/** data-key가 메시지 형식이면 그 값을 messageId로 쓴다. 아니면 null */
export function parseMessageKey(key: string): { messageId: string; idNumber: number } | null {
  const match = MESSAGE_KEY_PATTERN.exec(key);
  if (!match?.[1]) return null;
  const idNumber = Number(match[1]);
  return Number.isSafeInteger(idNumber) ? { messageId: key, idNumber } : null;
}

export function messageTimeFromKey(key: string, now: number = Date.now()): MessageTime {
  const parsed = parseMessageKey(key);
  if (!parsed) return { status: 'UNAVAILABLE', reason: 'ID_PARSE_FAILED' };
  const epochMs = ID_TIME_BASE - parsed.idNumber;
  if (epochMs < EARLIEST_VALID_MS || epochMs > now + FUTURE_TOLERANCE_MS) {
    return { status: 'UNAVAILABLE', reason: 'OUT_OF_RANGE' };
  }
  return { status: 'OK', epochMs, source: 'MESSAGE_ID_RULE' };
}
