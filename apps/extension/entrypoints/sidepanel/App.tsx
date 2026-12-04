import { lazy, Suspense } from 'react';
import { Toaster } from '@/components/ui/sonner';
import type { Screen } from '@/features/navigation/screen';
import { type ScreenActions, ScreenView } from '@/features/navigation/screen-view';

/**
 * 개발 빌드에서만 화면 상태 메뉴(Mock)를 불러온다.
 * 프로덕션 빌드에서는 import.meta.env.DEV가 false로 치환되어 이 import가 번들에서 제거된다.
 */
const DevScreenPreview = import.meta.env.DEV
  ? lazy(() => import('@/features/dev-tools/dev-screen-preview'))
  : null;

/** 채팅방 인식(Phase 03) 전까지의 시작 화면 */
const INITIAL_SCREEN: Screen = { id: 'ENTRY', room: { status: 'DETECTING' } };

/** 실제 동작은 채팅방 인식(Phase 03)·기능 통합(Phase 05)에서 연결한다 */
const pendingActions: ScreenActions = {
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

export default function App() {
  return (
    <div className="flex h-dvh flex-col">
      {DevScreenPreview ? (
        <Suspense>
          <DevScreenPreview />
        </Suspense>
      ) : (
        <ScreenView screen={INITIAL_SCREEN} actions={pendingActions} />
      )}
      <Toaster />
    </div>
  );
}
