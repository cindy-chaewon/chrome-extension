import { type CoveredPeriod, type RequestedRange, toKstDate } from '@previously-on/shared';

/**
 * 범위·날짜 표기 (DECISIONS D-19, D-21). 날짜는 KST 기준이다.
 * 저장한 이야기는 불변 스냅샷이므로 "지금까지"처럼 현재 시점을 뜻하는 표기는 생성 중에만 쓴다.
 */

/** `YYYY-MM-DD` → `YYYY.MM.DD` */
function dotDate(date: string): string {
  return date.replaceAll('-', '.');
}

/** CUSTOM 범위: `2026.11.25 — 12.01`, 연도가 다르면 `2025.12.30 — 2026.01.02`, 하루면 `2026.11.18 하루의 이야기` */
function formatCustomRange(startDate: string, endDate: string): string {
  if (startDate === endDate) return `${dotDate(startDate)} 하루의 이야기`;
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  const end = sameYear ? dotDate(endDate.slice(5)) : dotDate(endDate);
  return `${dotDate(startDate)} — ${end}`;
}

/** S-05 생성 중 범위 배지 */
export function formatRequestedRange(range: RequestedRange): string {
  return range.type === 'ALL'
    ? '처음부터 지금까지'
    : formatCustomRange(range.startDate, range.endDate);
}

/** S-03 카드 · S-06 · S-07 범위 (생성 결과 기준) */
export function formatRecapRange(range: RequestedRange, covered: CoveredPeriod): string {
  if (range.type === 'CUSTOM') return formatCustomRange(range.startDate, range.endDate);
  if (covered.endAt === null) return '처음부터 생성 시점까지';
  return `처음부터 ${dotDate(toKstDate(new Date(covered.endAt)))}까지`;
}

/** ISO 시각 → KST `12월 4일` */
export function formatMonthDay(isoDateTime: string): string {
  const [, month, day] = toKstDate(new Date(isoDateTime)).split('-').map(Number);
  return `${month}월 ${day}일`;
}
