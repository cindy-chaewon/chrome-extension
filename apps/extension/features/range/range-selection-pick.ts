interface PickedRange {
  startDate: string | null;
  endDate: string | null;
}

/**
 * 기간 달력에서 날짜 하나를 눌렀을 때의 다음 범위 ('YYYY-MM-DD'는 문자열 비교로 순서가 맞다).
 * - 시작일이 없거나 이미 기간이 완성됐으면: 누른 날이 새 시작일
 * - 시작일보다 이른 날을 누르면: 그 날로 시작일을 바꾼다
 * - 시작일과 같거나 이후면: 종료일이 된다 (같은 날을 두 번 누르면 하루 범위)
 */
export function nextRangeOnDayClick(current: PickedRange, day: string): PickedRange {
  const { startDate, endDate } = current;
  if (!startDate || endDate || day < startDate) return { startDate: day, endDate: null };
  return { startDate, endDate: day };
}
