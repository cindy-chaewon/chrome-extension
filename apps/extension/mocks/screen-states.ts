import { RECAP_ERROR_CODES, type RecapErrorCode } from '@previously-on/shared';
import type { Screen } from '@/features/navigation/screen';
import type { RangeSelection, RangeSelectionErrorCode } from '@/features/range/range-selection';
import type { RecapError } from '@/features/recap/recap-error';
import { allRange, customRange } from './ranges';
import {
  generatedRecap,
  generatedRecapLongText,
  generatedRecapMinimal,
  savedRecapDetail,
  savedRecaps,
} from './recaps';
import { entryRoomContexts, roomReady, roomReadyDateUnavailable } from './room-context';

/**
 * 화면별 상태 Mock (개발·테스트 전용). 마크업 단계에서 컴포넌트에 props로 넘겨 화면 상태를 확인한다.
 * 화면 전환 Mock UI(스위처)는 아직 만들지 않는다.
 */

/** S-01 서비스 진입 4가지 */
export const entryScreens: Screen[] = entryRoomContexts.map((room) => ({ id: 'ENTRY', room }));

/** S-02 범위 선택 입력 */
export const rangeSelections = {
  all: { mode: 'ALL' },
  customEmpty: { mode: 'CUSTOM', startDate: null, endDate: null },
  customValid: { mode: 'CUSTOM', startDate: '2026-11-25', endDate: '2026-12-01' },
  singleDay: { mode: 'CUSTOM', startDate: '2026-12-04', endDate: '2026-12-04' },
  endBeforeStart: { mode: 'CUSTOM', startDate: '2026-12-01', endDate: '2026-11-25' },
  // 실제 오늘 날짜로 검증하는 개발 메뉴에서도 항상 미래가 되도록 먼 날짜를 쓴다
  futureDate: { mode: 'CUSTOM', startDate: '2026-12-01', endDate: '2099-01-01' },
  beforeFirstPlay: { mode: 'CUSTOM', startDate: '2026-11-10', endDate: '2026-11-20' },
} satisfies Record<string, RangeSelection>;

const homeCreate = (
  selection: RangeSelection,
  rangeError: RangeSelectionErrorCode | null = null,
): Screen => ({
  id: 'HOME_CREATE',
  room: roomReady,
  selection,
  rangeError,
  savedCount: savedRecaps.length,
});

export const homeCreateScreens = {
  all: homeCreate(rangeSelections.all),
  customEmpty: homeCreate(rangeSelections.customEmpty),
  customValid: homeCreate(rangeSelections.customValid),
  singleDay: homeCreate(rangeSelections.singleDay),
  endBeforeStart: homeCreate(rangeSelections.endBeforeStart),
  futureDate: homeCreate(rangeSelections.futureDate),
  beforeFirstPlay: homeCreate(rangeSelections.beforeFirstPlay),
  /** 직접 날짜 선택 비활성 */
  dateUnavailable: {
    id: 'HOME_CREATE',
    room: roomReadyDateUnavailable,
    selection: rangeSelections.all,
    rangeError: null,
    savedCount: savedRecaps.length,
  },
  /** 수집 결과 선택 기간에 대화가 없어 S-02로 돌아옴 */
  noMessagesInRange: homeCreate(rangeSelections.customValid, 'NO_MESSAGES_IN_RANGE'),
} satisfies Record<string, Screen>;

/** S-03 저장한 이야기 목록 */
export const homeSavedScreens = {
  list: { id: 'HOME_SAVED', room: roomReady, list: { status: 'SUCCESS', recaps: savedRecaps } },
  empty: { id: 'HOME_SAVED', room: roomReady, list: { status: 'SUCCESS', recaps: [] } },
  loading: { id: 'HOME_SAVED', room: roomReady, list: { status: 'LOADING' } },
  error: { id: 'HOME_SAVED', room: roomReady, list: { status: 'ERROR' } },
} satisfies Record<string, Screen>;

const ERROR_SOURCES: Record<RecapErrorCode, RecapError['source']> = {
  COLLECTION_INCOMPLETE: 'COLLECTION',
  NO_MESSAGES_IN_RANGE: 'COLLECTION',
  NO_MESSAGES: 'COLLECTION',
  COMPLETENESS_UNKNOWN: 'COLLECTION',
  INPUT_TOO_LARGE: 'SERVER',
  NETWORK_ERROR: 'CLIENT',
  PROVIDER_TIMEOUT: 'SERVER',
  INVALID_AI_RESPONSE: 'SERVER',
  RATE_LIMITED: 'SERVER',
  CONTENT_BLOCKED: 'SERVER',
  CONTEXT_CHANGED: 'COLLECTION',
  INVALID_REQUEST: 'SERVER',
  INTERNAL_ERROR: 'SERVER',
};

/** S-05 생성 진행 (ALL → "처음부터 지금까지", CUSTOM) */
export const generatingScreens = {
  inProgressAll: { id: 'GENERATING', generation: { status: 'IN_PROGRESS', range: allRange } },
  inProgressCustom: {
    id: 'GENERATING',
    generation: { status: 'IN_PROGRESS', range: customRange },
  },
} satisfies Record<string, Screen>;

/** S-05 오류 코드별 상태 (CONTEXT_CHANGED는 실제로는 오류 화면 대신 Toast로 처리) */
export const generationErrorScreens = Object.fromEntries(
  RECAP_ERROR_CODES.map((code) => [
    code,
    {
      id: 'GENERATING',
      generation: {
        status: 'FAILED',
        range: customRange,
        error: { code, source: ERROR_SOURCES[code] },
      },
    } satisfies Screen,
  ]),
) as Record<RecapErrorCode, Screen>;

/** S-06 새로 생성한 이야기 */
export const resultScreens = {
  full: { id: 'RESULT', recap: generatedRecap, save: { status: 'IDLE' }, dialog: null },
  noOptionalContent: {
    id: 'RESULT',
    recap: generatedRecapMinimal,
    save: { status: 'IDLE' },
    dialog: null,
  },
  /** 긴 제목·긴 본문·최대 개수 + 하루 범위 */
  longText: {
    id: 'RESULT',
    recap: generatedRecapLongText,
    save: { status: 'IDLE' },
    dialog: null,
  },
  saving: { id: 'RESULT', recap: generatedRecap, save: { status: 'SAVING' }, dialog: null },
  saved: { id: 'RESULT', recap: generatedRecap, save: { status: 'SAVED' }, dialog: null },
  saveFailed: { id: 'RESULT', recap: generatedRecap, save: { status: 'FAILED' }, dialog: null },
  /** S-06-D 저장 공간 부족 */
  storageFull: {
    id: 'RESULT',
    recap: generatedRecap,
    save: { status: 'UNAVAILABLE', reason: 'STORAGE_FULL' },
    dialog: null,
  },
  /** M-03 미저장 결과 확인 */
  unsavedExitDialog: {
    id: 'RESULT',
    recap: generatedRecap,
    save: { status: 'IDLE' },
    dialog: 'UNSAVED_EXIT',
  },
} satisfies Record<string, Screen>;

/** S-07 저장한 이야기 상세 */
export const savedDetailScreens = {
  detail: { id: 'SAVED_DETAIL', recap: savedRecapDetail, dialog: null },
  /** M-02 삭제 확인 */
  deleteDialog: { id: 'SAVED_DETAIL', recap: savedRecapDetail, dialog: 'DELETE_CONFIRM' },
} satisfies Record<string, Screen>;
