import type { SaveState } from './recap-states';

/** S-06·S-07 Toast 문구 */
export const RECAP_TOAST = {
  /** Figma S-06-B */
  saved: '지난 이야기를 저장했어요.',
  /** Figma에 문구 없음 — 임시 문구, 사용자 확인 필요 */
  copied: '지난 이야기를 복사했어요.',
} as const;

type UnavailableReason = Extract<SaveState, { status: 'UNAVAILABLE' }>['reason'];

/** S-06-D 저장 불가 안내 배너 */
export const SAVE_UNAVAILABLE_NOTICE: Record<
  UnavailableReason,
  { title: string; description: string }
> = {
  /** Figma S-06-D */
  STORAGE_FULL: {
    title: '저장 공간이 부족해요.',
    description: '기존 이야기를 정리하거나 지금 이야기를 복사해 주세요.',
  },
};
