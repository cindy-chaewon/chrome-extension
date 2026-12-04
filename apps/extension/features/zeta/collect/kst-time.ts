import { isValidCalendarDate } from '@previously-on/shared';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** KST 날짜(`YYYY-MM-DD`)의 00:00을 epoch ms로. 존재하지 않는 날짜면 null */
export function kstDateStartEpochMs(date: string): number | null {
  if (!isValidCalendarDate(date)) return null;
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return Date.UTC(year, month - 1, day) - KST_OFFSET_MS;
}
