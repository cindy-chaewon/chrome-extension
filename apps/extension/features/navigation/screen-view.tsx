import type { RequestedRange, SavedRecap } from '@previously-on/shared';
import { AppHeader } from '@/components/common/app-header';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { PanelLayout } from '@/components/common/panel-layout';
import { Button } from '@/components/ui/button';
import { EntryStatusView } from '@/features/entry/entry-status-view';
import {
  GenerationErrorActions,
  GenerationErrorView,
} from '@/features/generation/generation-error-view';
import { GenerationProgressView } from '@/features/generation/generation-progress-view';
import { HomeLayout, type HomeTab } from '@/features/home/home-layout';
import { GenerateAction } from '@/features/range/generate-action';
import { type RangeSelection, validateRangeSelection } from '@/features/range/range-selection';
import { RangeSelectionForm } from '@/features/range/range-selection-form';
import { GeneratedRecapActions, SavedRecapActions } from '@/features/recap/recap-action-bar';
import { RecapContentView } from '@/features/recap/recap-content';
import { RECAP_DIALOG } from '@/features/recap/recap-messages';
import { SaveUnavailableBanner } from '@/features/recap/save-unavailable-banner';
import { SavedRecapListView } from '@/features/saved/saved-recap-list-view';
import type { Screen } from './screen';

/** 화면에서 일어나는 사용자 동작. 실제 동작은 LiveApp(Phase 05), 개발용 미리보기는 DevScreenPreview가 연결한다. */
export interface ScreenActions {
  back: () => void;
  retryRoomDetection: () => void;
  /** S-02 범위 선택 변경 (선택을 바꾸면 이전 수집 결과 오류는 지운다) */
  changeRangeSelection: (selection: RangeSelection) => void;
  /** S-02 지난 이야기 만들기 (유효한 범위일 때만 호출된다 → S-05) */
  startGeneration: (range: RequestedRange) => void;
  /** S-05 만들기 취소 (→ S-02, 기존 범위 유지 + Toast) */
  cancelGeneration: () => void;
  /** S-05 오류 다시 시도 (같은 범위로 수집 단계부터) */
  retryGeneration: () => void;
  /** S-05 오류 범위 다시 선택 (→ S-02, 기존 범위 유지) */
  reselectRange: () => void;
  /** S-05 오류 돌아가기 (→ S-02) */
  leaveGeneration: () => void;
  /** S-02 ↔ S-03 탭 전환 (S-03 빈 상태의 지난 이야기 만들기 포함) */
  selectHomeTab: (tab: HomeTab) => void;
  /** S-03 카드 → S-07 */
  openSavedRecap: (recap: SavedRecap) => void;
  /** S-03 조회 실패 → 다시 불러오기 */
  retryLoadSavedRecaps: () => void;
  /** S-06 저장하기 · 저장 다시 시도 */
  saveRecap: () => void;
  /** S-06 저장 후 보러 가기 (→ S-03) */
  viewSavedRecaps: () => void;
  /** S-06·S-07 이야기 전체 복사 */
  copyRecap: () => void;
  /** S-07 삭제하기 (→ M-02) */
  requestDelete: () => void;
  /** M-02·M-03 취소 · ESC · 바깥 클릭 (모달만 닫고 화면 유지) */
  closeDialog: () => void;
  /** M-02 삭제하기 (→ S-03 + Toast) */
  confirmDelete: () => void;
  /** M-03 나가기 (미저장 결과 폐기 → S-02) */
  confirmUnsavedExit: () => void;
}

interface ScreenViewProps {
  screen: Screen;
  actions: ScreenActions;
}

/**
 * 화면 상태(Screen) → 화면 렌더링. 화면별 본문은 마크업 단계마다 채운다.
 * 헤더 종류는 Figma 기준: S-01·02·03 로고 / S-05 제목 / S-06·07 뒤로가기 + 제목.
 */
export function ScreenView({ screen, actions }: ScreenViewProps) {
  switch (screen.id) {
    case 'ENTRY':
      return (
        <PanelLayout header={<AppHeader variant="brand" />}>
          <EntryStatusView room={screen.room} onRetry={actions.retryRoomDetection} />
        </PanelLayout>
      );
    case 'HOME_CREATE': {
      const result = validateRangeSelection(screen.selection, {
        dateSelection: screen.room.dateSelection,
        firstPlayDate: screen.room.firstPlayDate,
      });
      return (
        <HomeLayout
          room={screen.room}
          activeTab="CREATE"
          savedCount={screen.savedCount}
          onTabChange={actions.selectHomeTab}
          footer={
            <GenerateAction
              disabled={!result.ok}
              onGenerate={() => {
                if (result.ok) actions.startGeneration(result.range);
              }}
            />
          }
        >
          <RangeSelectionForm
            room={screen.room}
            selection={screen.selection}
            rangeError={screen.rangeError}
            onChange={actions.changeRangeSelection}
          />
        </HomeLayout>
      );
    }
    case 'HOME_SAVED':
      return (
        <HomeLayout
          room={screen.room}
          activeTab="SAVED"
          // 목록을 불러온 경우에만 개수를 안다 (불러오는 중·실패 시 숫자 없음)
          savedCount={screen.list.status === 'SUCCESS' ? screen.list.recaps.length : null}
          onTabChange={actions.selectHomeTab}
        >
          <SavedRecapListView
            list={screen.list}
            onOpenRecap={actions.openSavedRecap}
            onCreate={() => actions.selectHomeTab('CREATE')}
            onRetry={actions.retryLoadSavedRecaps}
          />
        </HomeLayout>
      );
    case 'GENERATING': {
      const { generation } = screen;
      const errorActions = {
        RETRY: actions.retryGeneration,
        RESELECT_RANGE: actions.reselectRange,
        GO_BACK: actions.leaveGeneration,
      };
      return (
        <PanelLayout
          header={<AppHeader variant="title" title="지난 이야기 만들기" />}
          footer={
            generation.status === 'IN_PROGRESS' ? (
              <Button variant="secondary" onClick={actions.cancelGeneration}>
                만들기 취소
              </Button>
            ) : (
              <GenerationErrorActions
                error={generation.error}
                onAction={(action) => errorActions[action]()}
              />
            )
          }
        >
          {generation.status === 'IN_PROGRESS' ? (
            <GenerationProgressView range={generation.range} />
          ) : (
            <GenerationErrorView error={generation.error} />
          )}
        </PanelLayout>
      );
    }
    case 'RESULT':
      return (
        <PanelLayout
          header={
            <>
              <AppHeader variant="back" title="지난 이야기" onBack={actions.back} />
              {screen.save.status === 'UNAVAILABLE' && (
                <SaveUnavailableBanner reason={screen.save.reason} />
              )}
            </>
          }
          footer={
            <GeneratedRecapActions
              save={screen.save}
              onSave={actions.saveRecap}
              onViewSaved={actions.viewSavedRecaps}
              onCopy={actions.copyRecap}
            />
          }
        >
          <RecapContentView
            recap={screen.recap}
            dateLabel={{ kind: 'created', at: screen.recap.createdAt }}
          />
          <ConfirmDialog
            open={screen.dialog === 'UNSAVED_EXIT'}
            {...RECAP_DIALOG.unsavedExit}
            onCancel={actions.closeDialog}
            onConfirm={actions.confirmUnsavedExit}
          />
        </PanelLayout>
      );
    case 'SAVED_DETAIL':
      return (
        <PanelLayout
          header={<AppHeader variant="back" title="저장한 이야기" onBack={actions.back} />}
          footer={<SavedRecapActions onCopy={actions.copyRecap} onDelete={actions.requestDelete} />}
        >
          <RecapContentView
            recap={screen.recap}
            dateLabel={{ kind: 'saved', at: screen.recap.savedAt }}
          />
          <ConfirmDialog
            open={screen.dialog === 'DELETE_CONFIRM'}
            {...RECAP_DIALOG.deleteConfirm}
            onCancel={actions.closeDialog}
            onConfirm={actions.confirmDelete}
          />
        </PanelLayout>
      );
  }
}
