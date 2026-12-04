import type { ScreenActions } from './screen-view';

/** 아직 연결하지 않은 동작. 생성·저장·목록 등은 기능 통합(Phase 05)에서 연결한다 */
export const pendingActions: ScreenActions = {
  back: () => undefined,
  retryRoomDetection: () => undefined,
  changeRangeSelection: () => undefined,
  startGeneration: () => undefined,
  cancelGeneration: () => undefined,
  retryGeneration: () => undefined,
  reselectRange: () => undefined,
  leaveGeneration: () => undefined,
  selectHomeTab: () => undefined,
  openSavedRecap: () => undefined,
  retryLoadSavedRecaps: () => undefined,
  saveRecap: () => undefined,
  viewSavedRecaps: () => undefined,
  copyRecap: () => undefined,
  requestDelete: () => undefined,
  closeDialog: () => undefined,
  confirmDelete: () => undefined,
  confirmUnsavedExit: () => undefined,
};
