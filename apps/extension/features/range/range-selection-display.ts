import {
  RANGE_SELECTION_ERROR_MESSAGES,
  type RangeSelection,
  type RangeSelectionErrorCode,
  type RangeSelectionResult,
} from './range-selection';

export interface RangeSelectionDisplay {
  /** 날짜 입력 아래에 보여 줄 오류 문구 하나. 없으면 null */
  message: string | null;
  /** 빨간 테두리·aria-invalid를 붙일 입력 */
  invalidFields: { startDate: boolean; endDate: boolean };
}

const NONE: RangeSelectionDisplay = {
  message: null,
  invalidFields: { startDate: false, endDate: false },
};

/**
 * 검증 결과 → S-02 화면 표시 (S-02-C).
 * - 처음부터 지금까지를 고르면 날짜 오류를 보이지 않는다.
 * - 날짜를 아직 고르지 않은 칸은 오류로 보지 않는다. 한 달력에서 시작일 → 종료일 순서로 고르므로
 *   중간 상태에 "선택해 주세요" 문구를 띄우지 않고 버튼만 비활성화한다(사용자 결정 2026-12-05).
 * - 오류가 여러 개면 검증 순서상 첫 번째 문구 하나만 보인다.
 * - 날짜 순서 오류는 두 입력 모두 빨간 테두리(Figma S-02-C).
 * - 입력 오류가 없을 때만 수집 결과 오류(선택 기간에 대화 없음)를 보인다. 입력을 고치라는 뜻이 아니라 테두리는 붙이지 않는다.
 * - 날짜 정보를 확인할 수 없으면 직접 날짜 선택 자체가 비활성화되어 여기서 다루지 않는다.
 */
export function getRangeSelectionDisplay(
  selection: RangeSelection,
  result: RangeSelectionResult,
  rangeError: RangeSelectionErrorCode | null,
): RangeSelectionDisplay {
  if (selection.mode === 'ALL') return NONE;

  const errors = result.ok
    ? []
    : result.errors.filter(
        (error) =>
          error.code !== 'DATE_SELECTION_UNAVAILABLE' &&
          error.code !== 'START_DATE_REQUIRED' &&
          error.code !== 'END_DATE_REQUIRED',
      );

  const first = errors[0];
  if (first) {
    const both = first.code === 'END_BEFORE_START' || first.field === 'range';
    return {
      message: RANGE_SELECTION_ERROR_MESSAGES[first.code],
      invalidFields: {
        startDate: both || first.field === 'startDate',
        endDate: both || first.field === 'endDate',
      },
    };
  }

  if (result.ok && rangeError) {
    return {
      message: RANGE_SELECTION_ERROR_MESSAGES[rangeError],
      invalidFields: NONE.invalidFields,
    };
  }
  return NONE;
}

/** 'YYYY-MM-DD' → 'YYYY.MM.DD' (날짜 입력 표시) */
export function formatDateInput(date: string): string {
  return date.replaceAll('-', '.');
}

/** 달력용: 'YYYY-MM-DD' ↔ 로컬 자정 Date. 달력 칸은 날짜 이름일 뿐이라 시간대 변환을 하지 않는다. */
export function calendarDateToDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day);
}

export function dateToCalendarDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
