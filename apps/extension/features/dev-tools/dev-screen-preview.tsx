import { useId, useState } from 'react';
import { AppHeader } from '@/components/common/app-header';
import { PanelLayout } from '@/components/common/panel-layout';
import { Button } from '@/components/ui/button';
import { GENERATION_TOAST } from '@/features/generation/generation-messages';
import { LiveApp } from '@/features/navigation/live-app';
import type { Screen } from '@/features/navigation/screen';
import { type ScreenActions, ScreenView } from '@/features/navigation/screen-view';
import { rangeSelectionFromRequestedRange } from '@/features/range/range-selection';
import { RECAP_TOAST } from '@/features/recap/recap-messages';
import { showToast } from '@/lib/toast';
import { screenCatalog } from '@/mocks/screen-catalog';
import { CollectionDiagnostics } from './collection-diagnostics';
import { ServerHealthCheck } from './server-health-check';
import { ZetaConnectionCheck } from './zeta-connection-check';

/**
 * 개발 빌드 전용: Side Panel 위쪽에서 화면 상태를 골라 Mock으로 렌더링한다.
 * App에서 import.meta.env.DEV일 때만 동적 import하므로 프로덕션 번들에 들어가지 않는다.
 */
const allItems = screenCatalog.flatMap((group) => group.items);
const BUTTON_GALLERY = 'dev:buttons';
const LAYOUT_CHECK = 'dev:layout';
const ZETA_CHECK = 'dev:zeta';
const COLLECTION_CHECK = 'dev:collect';
/** 실제 채팅방 인식으로 동작하는 앱 (Mock 아님) */
const LIVE_APP = 'dev:live';

/** Mock 화면의 모달 열림 여부만 바꾼다 */
function withDialog(screen: Screen, open: boolean): Screen {
  if (screen.id === 'RESULT') return { ...screen, dialog: open ? 'UNSAVED_EXIT' : null };
  if (screen.id === 'SAVED_DETAIL') return { ...screen, dialog: open ? 'DELETE_CONFIRM' : null };
  return screen;
}

/** S-05 → S-02로 돌아갈 때 기존 범위를 유지한 S-02 Mock (선택 기간에 대화 없음이면 그 오류도 함께) */
function homeWithRange(generating: Screen | undefined): Screen | null {
  const home = allItems.find((item) => item.key === 'S-02:all')?.screen;
  if (generating?.id !== 'GENERATING' || home?.id !== 'HOME_CREATE') return null;
  const { generation } = generating;
  return {
    ...home,
    selection: rangeSelectionFromRequestedRange(generation.range),
    rangeError:
      generation.status === 'FAILED' && generation.error.code === 'NO_MESSAGES_IN_RANGE'
        ? 'NO_MESSAGES_IN_RANGE'
        : null,
  };
}

export default function DevScreenPreview() {
  const selectId = useId();
  // ?screen=S-06:full 처럼 주소로 초기 화면을 고를 수 있다 (스크린샷 비교용).
  const [selectedKey, setSelectedKey] = useState(
    () => new URLSearchParams(window.location.search).get('screen') ?? LIVE_APP,
  );
  const [showHealth, setShowHealth] = useState(false);
  // 고른 Mock 화면을 조작한 결과(모달 열기·범위 선택). 다른 화면을 고르면 버린다.
  const [override, setOverride] = useState<Screen | null>(null);
  const selected = allItems.find((item) => item.key === selectedKey);
  const screen = override ?? selected?.screen;
  const selectScreen = (key: string) => {
    setSelectedKey(key);
    setOverride(null);
  };
  const setDialogOpen = (open: boolean) => {
    if (screen) setOverride(withDialog(screen, open));
  };

  /** 화면 전환·저장·복사·삭제는 연결하지 않는다. Toast·모달·범위 선택만 실제처럼 동작한다. */
  const actions: ScreenActions = {
    // 미저장 결과에서 뒤로가기 → M-03 (실제 분기는 Phase 05)
    back: () => {
      if (screen?.id === 'RESULT' && screen.save.status !== 'SAVED') setDialogOpen(true);
    },
    retryRoomDetection: () => undefined,
    // 범위를 바꾸면 수집 결과 오류(선택 기간에 대화 없음)는 지운다
    changeRangeSelection: (selection) => {
      if (screen?.id === 'HOME_CREATE') setOverride({ ...screen, selection, rangeError: null });
    },
    // 생성 시작·다시 시도 → 같은 범위의 생성 중 화면 (완료 → S-06 자동 이동은 Phase 05)
    startGeneration: (range) =>
      setOverride({ id: 'GENERATING', generation: { status: 'IN_PROGRESS', range } }),
    cancelGeneration: () => {
      setOverride(homeWithRange(screen));
      showToast(GENERATION_TOAST.canceled);
    },
    retryGeneration: () => {
      if (screen?.id === 'GENERATING')
        setOverride({
          id: 'GENERATING',
          generation: { status: 'IN_PROGRESS', range: screen.generation.range },
        });
    },
    reselectRange: () => setOverride(homeWithRange(screen)),
    leaveGeneration: () => selectScreen('S-02:all'),
    // S-02 ↔ S-03 탭은 해당 Mock 화면으로 바꿔 보여 준다
    selectHomeTab: (tab) => selectScreen(tab === 'CREATE' ? 'S-02:all' : 'S-03:list'),
    openSavedRecap: () => selectScreen('S-07:detail'),
    retryLoadSavedRecaps: () => undefined,
    saveRecap: () => showToast(RECAP_TOAST.saved),
    viewSavedRecaps: () => undefined,
    copyRecap: () => showToast(RECAP_TOAST.copied),
    requestDelete: () => setDialogOpen(true),
    closeDialog: () => setDialogOpen(false),
    confirmDelete: () => {
      setDialogOpen(false);
      showToast(RECAP_TOAST.deleted);
    },
    confirmUnsavedExit: () => setDialogOpen(false),
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-col gap-2 border-b-2 border-dashed border-warning bg-warning-soft px-3 py-2">
        <div className="flex items-center gap-2">
          <label htmlFor={selectId} className="shrink-0 text-caption-strong text-warning">
            DEV 화면
          </label>
          <select
            id={selectId}
            value={selectedKey}
            onChange={(event) => selectScreen(event.target.value)}
            className="min-w-0 flex-1 rounded-sm border border-input bg-popover px-2 py-1 text-caption text-foreground"
          >
            <option value={LIVE_APP}>실제 앱 (채팅방 인식)</option>
            {screenCatalog.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.items.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.key}
                  </option>
                ))}
              </optgroup>
            ))}
            <optgroup label="제타 연동 확인">
              <option value={ZETA_CHECK}>제타 연결 · 파서 (03-1·03-3)</option>
              <option value={COLLECTION_CHECK}>수집 진단 (03-4~03-6)</option>
            </optgroup>
            <optgroup label="컴포넌트">
              <option value={BUTTON_GALLERY}>Button</option>
              <option value={LAYOUT_CHECK}>PanelLayout (긴 본문 + 하단 고정)</option>
            </optgroup>
          </select>
          <button
            type="button"
            onClick={() => setShowHealth((value) => !value)}
            className="shrink-0 text-caption text-warning underline"
          >
            서버
          </button>
        </div>
        {showHealth && <ServerHealthCheck />}
      </div>

      <div className="min-h-0 flex-1">
        {selectedKey === LIVE_APP ? (
          <LiveApp />
        ) : screen ? (
          <ScreenView screen={screen} actions={actions} />
        ) : selectedKey === ZETA_CHECK ? (
          <ZetaConnectionCheck />
        ) : selectedKey === COLLECTION_CHECK ? (
          <CollectionDiagnostics />
        ) : selectedKey === LAYOUT_CHECK ? (
          <LayoutCheck />
        ) : (
          <ButtonGallery />
        )}
      </div>
    </div>
  );
}

/** Figma 컴포넌트 매핑의 버튼 variant 확인용 */
function ButtonGallery() {
  return (
    <div className="flex flex-col gap-3 p-4">
      <Button>지난 이야기 만들기</Button>
      <Button variant="secondary">복사하기</Button>
      <Button variant="destructive">삭제하기</Button>
      <Button disabled>저장할 수 없음</Button>
      <div className="flex gap-2">
        <Button className="flex-1">보러 가기</Button>
        <Button variant="secondary" className="flex-1">
          복사하기
        </Button>
      </div>
    </div>
  );
}

/** 헤더·하단은 고정되고 본문만 스크롤되는지 확인용 */
function LayoutCheck() {
  return (
    <PanelLayout
      header={
        <AppHeader
          variant="back"
          title="아주 긴 헤더 제목이 패널 너비를 넘어가면 말줄임으로 표시된다"
          onBack={() => undefined}
        />
      }
      bodyClassName="gap-4 px-5 py-6"
      footer={
        <div className="flex gap-2">
          <Button className="flex-1">저장하기</Button>
          <Button variant="secondary" className="flex-1">
            복사하기
          </Button>
        </div>
      }
    >
      {Array.from({ length: 30 }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 고정 길이 확인용 목록
        <p key={index} className="text-body-reading text-body">
          {index + 1}. 본문 스크롤 확인용 문단입니다. 헤더와 하단 액션은 그대로 있어야 합니다.
        </p>
      ))}
    </PanelLayout>
  );
}
