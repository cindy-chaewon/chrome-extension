import { getKstToday, isValidCalendarDate, type RequestedRange } from '@previously-on/shared';

/**
 * S-02 이야기 범위 선택 입력과 화면 검증 규칙.
 * 최종 요청 값은 shared의 RequestedRangeSchema로 다시 검증한다. 여기서는 화면 오류 문구를 정한다.
 */

export type RangeSelection =
  | { mode: 'ALL' }
  | { mode: 'CUSTOM'; startDate: string | null; endDate: string | null };

export type RangeSelectionErrorCode =
  | 'START_DATE_REQUIRED'
  | 'END_DATE_REQUIRED'
  | 'END_BEFORE_START'
  | 'FUTURE_DATE'
  | 'BEFORE_FIRST_PLAY'
  | 'DATE_SELECTION_UNAVAILABLE'
  /** 수집 결과 선택 기간에 대화가 없을 때 S-02로 돌아와 표시한다 (입력 검증으로는 생기지 않음). */
  | 'NO_MESSAGES_IN_RANGE';

/** Figma S-02 문구 */
export const RANGE_SELECTION_ERROR_MESSAGES: Record<RangeSelectionErrorCode, string> = {
  START_DATE_REQUIRED: '시작일을 선택해 주세요.',
  END_DATE_REQUIRED: '종료일을 선택해 주세요.',
  END_BEFORE_START: '종료일은 시작일과 같거나 이후여야 해요.',
  FUTURE_DATE: '오늘 이후의 날짜는 선택할 수 없어요.',
  BEFORE_FIRST_PLAY: '이야기가 시작된 날부터 선택할 수 있어요.',
  DATE_SELECTION_UNAVAILABLE: '지금은 날짜별로 이야기를 선택할 수 없어요.',
  NO_MESSAGES_IN_RANGE: '이 기간에는 함께한 이야기가 없어요. 다른 기간을 선택해 주세요.',
};

export interface RangeSelectionError {
  code: RangeSelectionErrorCode;
  field: 'startDate' | 'endDate' | 'range';
}

export type RangeSelectionResult =
  | { ok: true; range: RequestedRange }
  | { ok: false; errors: RangeSelectionError[] };

export interface RangeSelectionContext {
  dateSelection: 'AVAILABLE' | 'UNAVAILABLE';
  firstPlayDate: string | null;
  /** 테스트용. 기본값은 검증 시점의 KST 오늘 */
  today?: string;
}

/** 유효한 범위일 때만 생성 버튼을 활성화한다 (`ok: true`). */
export function validateRangeSelection(
  selection: RangeSelection,
  context: RangeSelectionContext,
): RangeSelectionResult {
  if (selection.mode === 'ALL') return { ok: true, range: { type: 'ALL' } };

  if (context.dateSelection === 'UNAVAILABLE') {
    return { ok: false, errors: [{ code: 'DATE_SELECTION_UNAVAILABLE', field: 'range' }] };
  }

  const today = context.today ?? getKstToday();
  const errors: RangeSelectionError[] = [];
  const start = selection.startDate;
  const end = selection.endDate;
  const validStart = start !== null && isValidCalendarDate(start) ? start : null;
  const validEnd = end !== null && isValidCalendarDate(end) ? end : null;

  if (!validStart) errors.push({ code: 'START_DATE_REQUIRED', field: 'startDate' });
  if (!validEnd) errors.push({ code: 'END_DATE_REQUIRED', field: 'endDate' });

  for (const [field, date] of [
    ['startDate', validStart],
    ['endDate', validEnd],
  ] as const) {
    if (!date) continue;
    if (date > today) errors.push({ code: 'FUTURE_DATE', field });
    else if (context.firstPlayDate && date < context.firstPlayDate) {
      errors.push({ code: 'BEFORE_FIRST_PLAY', field });
    }
  }

  if (validStart && validEnd && validStart > validEnd) {
    errors.push({ code: 'END_BEFORE_START', field: 'endDate' });
  }

  if (errors.length > 0 || !validStart || !validEnd) return { ok: false, errors };
  return { ok: true, range: { type: 'CUSTOM', startDate: validStart, endDate: validEnd } };
}

/** S-05에서 S-02로 돌아갈 때 기존 범위를 유지한다 (F-31 만들기 취소, F-36 범위 다시 선택) */
export function rangeSelectionFromRequestedRange(range: RequestedRange): RangeSelection {
  return range.type === 'ALL'
    ? { mode: 'ALL' }
    : { mode: 'CUSTOM', startDate: range.startDate, endDate: range.endDate };
}
