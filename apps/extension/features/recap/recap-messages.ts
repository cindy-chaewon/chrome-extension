import type { SaveState } from './recap-states';

/** S-06·S-07 Toast 문구 */
export const RECAP_TOAST = {
  /** Figma S-06-B */
  saved: '지난 이야기를 저장했어요.',
  /** Figma에 문구 없음 — 저장·삭제 Toast와 같은 말투로 정함 (사용자 확인, DECISIONS D-29) */
  copied: '지난 이야기를 복사했어요.',
  /** 클립보드 쓰기 실패 (사용자 확인, D-29) */
  copyFailed: '복사하지 못했어요. 다시 시도해 주세요.',
  /** Figma M-02 노트 */
  deleted: '지난 이야기를 삭제했어요.',
  /** 삭제 실패 (Figma에 문구 없음, 같은 말투) */
  deleteFailed: '삭제하지 못했어요. 다시 시도해 주세요.',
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

/** M-02·M-03 확인 모달 문구 (Figma) */
export const RECAP_DIALOG = {
  deleteConfirm: {
    title: '이 지난 이야기를 삭제할까요?',
    description: '삭제한 이야기는 다시 확인할 수 없어요.\n실제 제타 대화에는 영향을 주지 않아요.',
    confirmLabel: '삭제하기',
  },
  unsavedExit: {
    title: '아직 저장하지 않은 이야기가 있어요.',
    description: '지금 나가면 이 이야기는 사라져요.\n저장하지 않고 나갈까요?',
    confirmLabel: '나가기',
  },
} as const;
