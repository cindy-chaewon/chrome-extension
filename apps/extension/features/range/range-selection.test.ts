import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RANGE_SELECTION_ERROR_MESSAGES,
  type RangeSelectionContext,
  rangeSelectionFromRequestedRange,
  validateRangeSelection,
} from './range-selection';

const context: RangeSelectionContext = {
  dateSelection: 'AVAILABLE',
  firstPlayDate: '2026-11-17',
  today: '2026-12-04',
};

const custom = (startDate: string | null, endDate: string | null) =>
  ({ mode: 'CUSTOM', startDate, endDate }) as const;

describe('validateRangeSelection', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('처음부터 지금까지는 항상 유효하다', () => {
    expect(
      validateRangeSelection({ mode: 'ALL' }, { ...context, dateSelection: 'UNAVAILABLE' }),
    ).toEqual({ ok: true, range: { type: 'ALL' } });
  });

  it('유효한 기간과 하루를 RequestedRange로 만든다', () => {
    expect(validateRangeSelection(custom('2026-11-25', '2026-12-01'), context)).toEqual({
      ok: true,
      range: { type: 'CUSTOM', startDate: '2026-11-25', endDate: '2026-12-01' },
    });
    expect(validateRangeSelection(custom('2026-12-04', '2026-12-04'), context).ok).toBe(true);
    expect(validateRangeSelection(custom('2026-11-17', '2026-11-17'), context).ok).toBe(true);
  });

  it('시작일·종료일 누락', () => {
    expect(validateRangeSelection(custom(null, null), context)).toEqual({
      ok: false,
      errors: [
        { code: 'START_DATE_REQUIRED', field: 'startDate' },
        { code: 'END_DATE_REQUIRED', field: 'endDate' },
      ],
    });
  });

  it('존재하지 않는 날짜는 선택되지 않은 것으로 본다', () => {
    expect(validateRangeSelection(custom('2026-11-31', '2026-12-01'), context)).toMatchObject({
      ok: false,
      errors: [{ code: 'START_DATE_REQUIRED', field: 'startDate' }],
    });
  });

  it('종료일이 시작일보다 이르면 오류', () => {
    expect(validateRangeSelection(custom('2026-12-01', '2026-11-30'), context)).toEqual({
      ok: false,
      errors: [{ code: 'END_BEFORE_START', field: 'endDate' }],
    });
  });

  it('오늘 이후 날짜는 오류', () => {
    expect(validateRangeSelection(custom('2026-12-04', '2026-12-05'), context)).toEqual({
      ok: false,
      errors: [{ code: 'FUTURE_DATE', field: 'endDate' }],
    });
  });

  it('이야기가 시작된 날 이전은 오류', () => {
    expect(validateRangeSelection(custom('2026-11-16', '2026-11-20'), context)).toEqual({
      ok: false,
      errors: [{ code: 'BEFORE_FIRST_PLAY', field: 'startDate' }],
    });
  });

  it('최초 플레이일을 모르면 이전 날짜를 막지 않는다', () => {
    expect(
      validateRangeSelection(custom('2026-01-01', '2026-01-02'), {
        ...context,
        firstPlayDate: null,
      }).ok,
    ).toBe(true);
  });

  it('날짜 선택을 쓸 수 없으면 직접 선택을 막는다', () => {
    expect(
      validateRangeSelection(custom('2026-11-25', '2026-12-01'), {
        ...context,
        dateSelection: 'UNAVAILABLE',
      }),
    ).toEqual({ ok: false, errors: [{ code: 'DATE_SELECTION_UNAVAILABLE', field: 'range' }] });
  });

  it('today를 주지 않으면 검증 시점의 KST 날짜를 쓴다', () => {
    vi.useFakeTimers();
    const { today: _ignored, ...withoutToday } = context;
    const range = custom('2026-12-04', '2026-12-04');

    vi.setSystemTime(new Date('2026-12-03T14:59:59Z')); // 12-03 23:59:59 KST
    expect(validateRangeSelection(range, withoutToday).ok).toBe(false);
    vi.setSystemTime(new Date('2026-12-03T15:00:00Z')); // 12-04 00:00 KST
    expect(validateRangeSelection(range, withoutToday).ok).toBe(true);
  });

  it('모든 오류 코드에 Figma 문구가 있다', () => {
    for (const message of Object.values(RANGE_SELECTION_ERROR_MESSAGES)) {
      expect(message.trim()).not.toBe('');
    }
  });
});

describe('rangeSelectionFromRequestedRange', () => {
  it('요청 범위를 S-02 선택값으로 되돌린다', () => {
    expect(rangeSelectionFromRequestedRange({ type: 'ALL' })).toEqual({ mode: 'ALL' });
    expect(
      rangeSelectionFromRequestedRange({
        type: 'CUSTOM',
        startDate: '2026-11-25',
        endDate: '2026-12-01',
      }),
    ).toEqual({ mode: 'CUSTOM', startDate: '2026-11-25', endDate: '2026-12-01' });
  });
});
