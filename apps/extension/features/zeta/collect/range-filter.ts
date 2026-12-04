import type { RequestedRange } from '@previously-on/shared';
import { kstDateStartEpochMs } from './kst-time';
import type { ParsedMessageRow } from './parse-message';

const DAY_MS = 24 * 60 * 60 * 1000;

/** 직접 날짜 선택의 KST 경계: [시작일 00:00, 종료일 다음 날 00:00) */
export interface RangeBounds {
  startMs: number;
  endExclusiveMs: number;
}

export function customRangeBounds(range: RequestedRange): RangeBounds | null {
  if (range.type !== 'CUSTOM') return null;
  const startMs = kstDateStartEpochMs(range.startDate);
  const endStartMs = kstDateStartEpochMs(range.endDate);
  if (startMs === null || endStartMs === null) return null;
  return { startMs, endExclusiveMs: endStartMs + DAY_MS };
}

export type RangeFilterResult =
  | { status: 'OK'; messages: ParsedMessageRow[] }
  /** 직접 날짜인데 시각을 모르는 메시지가 있어 범위 안인지 판단할 수 없음 */
  | { status: 'DATE_UNKNOWN' };

/**
 * 수집한 메시지(오래된 순)에서 선택 범위의 메시지만 남긴다 (기술 문서 §3).
 * - 전체: 날짜와 관계없이 모두. 기준점 이후 새 메시지는 수집기가 이미 뺐다.
 * - 직접 날짜: KST 기준 시작일 00:00 이상, 종료일 다음 날 00:00 미만.
 *   시각을 모르는 메시지가 하나라도 있으면 범위 판정에 영향을 줄 수 있으므로 판단하지 않는다.
 */
export function filterByRange(
  messages: readonly ParsedMessageRow[],
  range: RequestedRange,
): RangeFilterResult {
  if (range.type === 'ALL') return { status: 'OK', messages: [...messages] };
  const bounds = customRangeBounds(range);
  if (!bounds) return { status: 'DATE_UNKNOWN' };

  const inRange: ParsedMessageRow[] = [];
  for (const message of messages) {
    if (message.time.status !== 'OK') return { status: 'DATE_UNKNOWN' };
    const { epochMs } = message.time;
    if (epochMs >= bounds.startMs && epochMs < bounds.endExclusiveMs) inRange.push(message);
  }
  return { status: 'OK', messages: inRange };
}
