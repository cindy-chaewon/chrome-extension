import {
  type CoveredPeriod,
  CoveredPeriodSchema,
  type RequestedRange,
  RequestedRangeSchema,
} from '@previously-on/shared';

/**
 * 범위 Mock (개발·테스트 전용). 날짜는 KST `YYYY-MM-DD`, 시각은 ISO 8601 UTC.
 * Figma 화면 예시 날짜를 쓴다 (기준일 2026-12-04).
 */

export const allRange: RequestedRange = RequestedRangeSchema.parse({ type: 'ALL' });

/** 2026.11.25 — 12.01 */
export const customRange: RequestedRange = RequestedRangeSchema.parse({
  type: 'CUSTOM',
  startDate: '2026-11-25',
  endDate: '2026-12-01',
});

/** 2026.11.18 하루의 이야기 */
export const singleDayRange: RequestedRange = RequestedRangeSchema.parse({
  type: 'CUSTOM',
  startDate: '2026-11-18',
  endDate: '2026-11-18',
});

/** ALL, 마지막 메시지 날짜 확인 → "처음부터 2026.11.20까지" (2026-11-20 22:10 KST) */
export const allCoveredWithEndDate: CoveredPeriod = CoveredPeriodSchema.parse({
  startAt: '2026-11-17T11:00:00Z',
  endAt: '2026-11-20T13:10:00Z',
  messageCount: 64,
});

/** ALL, 메시지 시각 확인 불가 → "처음부터 생성 시점까지" */
export const allCoveredWithoutEndDate: CoveredPeriod = CoveredPeriodSchema.parse({
  startAt: null,
  endAt: null,
  messageCount: 37,
});

/** CUSTOM 2026-11-25 ~ 12-01 안의 메시지 (11-25 09:30 KST ~ 12-01 23:40 KST) */
export const customCovered: CoveredPeriod = CoveredPeriodSchema.parse({
  startAt: '2026-11-25T00:30:00Z',
  endAt: '2026-12-01T14:40:00Z',
  messageCount: 48,
});

/** 하루 2026-11-18 (20:00 ~ 23:30 KST) */
export const singleDayCovered: CoveredPeriod = CoveredPeriodSchema.parse({
  startAt: '2026-11-18T11:00:00Z',
  endAt: '2026-11-18T14:30:00Z',
  messageCount: 12,
});
