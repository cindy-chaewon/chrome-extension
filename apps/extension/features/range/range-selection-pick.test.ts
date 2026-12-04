import { describe, expect, it } from 'vitest';
import { nextRangeOnDayClick } from './range-selection-pick';

describe('nextRangeOnDayClick', () => {
  it('첫 클릭은 시작일', () => {
    expect(nextRangeOnDayClick({ startDate: null, endDate: null }, '2026-11-25')).toEqual({
      startDate: '2026-11-25',
      endDate: null,
    });
  });

  it('두 번째 클릭은 종료일', () => {
    expect(nextRangeOnDayClick({ startDate: '2026-11-25', endDate: null }, '2026-12-01')).toEqual({
      startDate: '2026-11-25',
      endDate: '2026-12-01',
    });
  });

  it('같은 날을 두 번 누르면 하루 범위', () => {
    expect(nextRangeOnDayClick({ startDate: '2026-12-04', endDate: null }, '2026-12-04')).toEqual({
      startDate: '2026-12-04',
      endDate: '2026-12-04',
    });
  });

  it('시작일보다 이른 날은 새 시작일', () => {
    expect(nextRangeOnDayClick({ startDate: '2026-12-01', endDate: null }, '2026-11-25')).toEqual({
      startDate: '2026-11-25',
      endDate: null,
    });
  });

  it('기간이 완성된 뒤 누르면 새 기간을 시작', () => {
    expect(
      nextRangeOnDayClick({ startDate: '2026-11-25', endDate: '2026-12-01' }, '2026-11-28'),
    ).toEqual({ startDate: '2026-11-28', endDate: null });
  });
});
