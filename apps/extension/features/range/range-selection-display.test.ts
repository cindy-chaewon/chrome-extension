import { describe, expect, it } from 'vitest';
import { type RangeSelection, validateRangeSelection } from './range-selection';
import {
  calendarDateToDate,
  dateToCalendarDate,
  formatDateInput,
  getRangeSelectionDisplay,
} from './range-selection-display';

const context = {
  dateSelection: 'AVAILABLE',
  firstPlayDate: '2026-11-18',
  today: '2026-12-04',
} as const;
const display = (selection: RangeSelection, rangeError: 'NO_MESSAGES_IN_RANGE' | null = null) =>
  getRangeSelectionDisplay(selection, validateRangeSelection(selection, context), rangeError);
const custom = (startDate: string | null, endDate: string | null): RangeSelection => ({
  mode: 'CUSTOM',
  startDate,
  endDate,
});

describe('getRangeSelectionDisplay', () => {
  it('처음부터 지금까지는 오류를 보이지 않는다', () => {
    expect(display({ mode: 'ALL' }, 'NO_MESSAGES_IN_RANGE').message).toBeNull();
  });

  it('두 날짜가 모두 비어 있으면 문구 없이 둔다', () => {
    expect(display(custom(null, null))).toEqual({
      message: null,
      invalidFields: { startDate: false, endDate: false },
    });
  });

  it('시작일만 고른 중간 상태에도 문구 없이 둔다', () => {
    expect(display(custom('2026-11-25', null))).toEqual({
      message: null,
      invalidFields: { startDate: false, endDate: false },
    });
  });

  it('날짜 순서 오류는 두 입력을 모두 표시한다 (S-02-C)', () => {
    expect(display(custom('2026-12-01', '2026-11-25'))).toEqual({
      message: '종료일은 시작일과 같거나 이후여야 해요.',
      invalidFields: { startDate: true, endDate: true },
    });
  });

  it('미래 날짜와 최초 플레이 이전 날짜는 해당 입력만 표시한다', () => {
    expect(display(custom('2026-12-01', '2026-12-05'))).toEqual({
      message: '오늘 이후의 날짜는 선택할 수 없어요.',
      invalidFields: { startDate: false, endDate: true },
    });
    expect(display(custom('2026-11-10', '2026-11-20'))).toEqual({
      message: '이야기가 시작된 날부터 선택할 수 있어요.',
      invalidFields: { startDate: true, endDate: false },
    });
  });

  it('입력이 올바를 때만 수집 결과 오류를 테두리 없이 보인다', () => {
    expect(display(custom('2026-11-25', '2026-12-01'), 'NO_MESSAGES_IN_RANGE')).toEqual({
      message: '이 기간에는 함께한 이야기가 없어요. 다른 기간을 선택해 주세요.',
      invalidFields: { startDate: false, endDate: false },
    });
    expect(display(custom('2026-12-01', '2026-11-25'), 'NO_MESSAGES_IN_RANGE').message).toBe(
      '종료일은 시작일과 같거나 이후여야 해요.',
    );
  });
});

describe('날짜 변환', () => {
  it('입력 표시는 점으로 구분한다', () => {
    expect(formatDateInput('2026-11-25')).toBe('2026.11.25');
  });

  it('달력 Date와 서로 바꿔도 같은 날짜다', () => {
    for (const date of ['2026-01-01', '2026-02-28', '2026-12-31', '2028-02-29']) {
      expect(dateToCalendarDate(calendarDateToDate(date))).toBe(date);
    }
  });
});
