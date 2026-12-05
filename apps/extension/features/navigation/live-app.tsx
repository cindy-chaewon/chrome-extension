import type { GeneratedRecap, RequestedRange, SavedRecap } from '@previously-on/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GENERATION_TOAST } from '@/features/generation/generation-messages';
import type { HomeTab } from '@/features/home/home-layout';
import type { RangeSelection, RangeSelectionErrorCode } from '@/features/range/range-selection';
import { copyRecap } from '@/features/recap/copy-recap';
import { type GenerationJob, startGenerationJob } from '@/features/recap/recap-generation-job';
import { RECAP_TOAST } from '@/features/recap/recap-messages';
import type { GenerationState, SaveState } from '@/features/recap/recap-states';
import {
  useSavedRecapMutations,
  useSavedRecaps,
  useSavedRecapsSync,
} from '@/features/saved/use-saved-recaps';
import { connectionKey } from '@/features/zeta/collect/collection-session';
import { useActiveRoom } from '@/hooks/use-active-room';
import { showToast } from '@/lib/toast';
import { SavedRecapWriteError } from '@/repositories/saved-recap-repository';
import type { Screen } from './screen';
import { ScreenView } from './screen-view';

/**
 * 생성·결과·상세 화면. 모두 시작한 채팅방(roomId)에 묶인다.
 * 다른 채팅방이 인식되면 버리고(F-60), 제타가 아닌 탭에 잠깐 다녀오는 동안에는 유지한다(DECISIONS D-29).
 * 메모리에만 있으므로 패널을 닫으면 사라진다(복구 없음).
 */
type Flow =
  | { id: 'GENERATING'; roomId: string; generation: GenerationState }
  | {
      id: 'RESULT';
      roomId: string;
      recap: GeneratedRecap;
      save: SaveState;
      dialog: 'UNSAVED_EXIT' | null;
    }
  | { id: 'SAVED_DETAIL'; roomId: string; recap: SavedRecap; dialog: 'DELETE_CONFIRM' | null };

/** S-02·S-03 화면 상태. 채팅방 단위이며 다른 채팅방이 인식되면 처음 값으로 돌아간다 */
interface HomeState {
  roomId: string;
  tab: HomeTab;
  selection: RangeSelection;
  /** 수집 결과로 S-02에 돌아와 표시하는 범위 오류. 선택을 바꾸면 지운다 */
  rangeError: RangeSelectionErrorCode | null;
}

const initialHome = (roomId: string): HomeState => ({
  roomId,
  tab: 'CREATE',
  selection: { mode: 'ALL' },
  rangeError: null,
});

/**
 * 실제 앱: 현재 탭의 채팅방 인식 결과로 S-01 · S-02 · S-03을 보여 주고,
 * 생성(S-05) → 결과(S-06) → 저장·복사, 저장한 이야기(S-07) 복사·삭제를 연결한다.
 */
export function LiveApp() {
  const { room, connection, retry } = useActiveRoom();
  const roomId = room.status === 'READY' ? room.roomId : null;

  const [homeState, setHomeState] = useState<HomeState | null>(null);
  const home = homeState && homeState.roomId === roomId ? homeState : initialHome(roomId ?? '');
  const updateHome = useCallback(
    (targetRoomId: string, patch: Partial<Omit<HomeState, 'roomId'>>) => {
      setHomeState((previous) => ({
        ...(previous?.roomId === targetRoomId ? previous : initialHome(targetRoomId)),
        ...patch,
      }));
    },
    [],
  );

  const [flow, setFlow] = useState<Flow | null>(null);
  const job = useRef<GenerationJob | null>(null);

  const saved = useSavedRecaps(roomId);
  useSavedRecapsSync();
  const { save, remove } = useSavedRecapMutations();

  // 다른 채팅방이 인식되면 이전 채팅방의 생성·결과·상세는 보여 주지 않고 버린다
  const otherRoom = flow !== null && roomId !== null && roomId !== flow.roomId;
  const activeFlow = otherRoom ? null : flow;
  useEffect(() => {
    if (otherRoom) setFlow(null);
  }, [otherRoom]);

  // 수집 중에는 탭·채팅방·프레임이 바뀌면, 수집 뒤에는 다른 채팅방이 인식되면 작업을 멈춘다
  const key = connectionKey(connection);
  useEffect(() => {
    const current = job.current;
    if (!current) return;
    const changed =
      current.phase() === 'COLLECTING'
        ? current.key !== key
        : roomId !== null && roomId !== current.roomId;
    if (changed) current.invalidate();
  }, [key, roomId]);

  // 패널을 닫으면(화면이 사라지면) 진행 중인 작업을 취소한다
  useEffect(() => () => job.current?.cancel(), []);

  /** 현재 채팅방에서 생성 작업을 시작한다. 지금 탭이 그 채팅방이 아니면 시작하지 못한다(false) */
  const runGeneration = (range: RequestedRange, targetRoomId: string): boolean => {
    if (room.status !== 'READY' || room.roomId !== targetRoomId || !connection) return false;
    job.current?.cancel();
    const current = startGenerationJob({ connection, plotTitle: room.plotTitle, range });
    job.current = current;
    setFlow({
      id: 'GENERATING',
      roomId: current.roomId,
      generation: { status: 'IN_PROGRESS', range },
    });
    void current.result.then((outcome) => {
      if (job.current !== current) return; // 취소·새 작업 이후 도착한 결과는 버린다
      job.current = null;
      switch (outcome.status) {
        case 'SUCCESS':
          setFlow({
            id: 'RESULT',
            roomId: current.roomId,
            recap: outcome.recap,
            save: { status: 'IDLE' },
            dialog: null,
          });
          return;
        case 'FAILED':
          setFlow({
            id: 'GENERATING',
            roomId: current.roomId,
            generation: { status: 'FAILED', range, error: outcome.error },
          });
          return;
        case 'CONTEXT_CHANGED':
          setFlow(null);
          showToast(GENERATION_TOAST.contextChanged);
          return;
        case 'CANCELLED':
          setFlow(null);
          return;
      }
    });
    return true;
  };

  /** 비동기 저장·삭제가 끝났을 때 화면이 아직 같은 이야기를 보여 줄 때만 바꾼다 */
  const updateFlowFor = (recapId: string, update: (current: Flow) => Flow | null) => {
    setFlow((current) =>
      current && current.id !== 'GENERATING' && current.recap.id === recapId
        ? update(current)
        : current,
    );
  };

  const saveResult = async () => {
    if (activeFlow?.id !== 'RESULT') return;
    const { recap, save: state } = activeFlow;
    if (state.status !== 'IDLE' && state.status !== 'FAILED') return; // 중복 저장 방지 (F-41)
    const setSave = (next: SaveState) =>
      updateFlowFor(recap.id, (current) =>
        current.id === 'RESULT' ? { ...current, save: next } : current,
      );
    setSave({ status: 'SAVING' });
    try {
      await save(recap);
      setSave({ status: 'SAVED' });
      showToast(RECAP_TOAST.saved);
    } catch (error) {
      setSave(
        error instanceof SavedRecapWriteError && error.reason === 'STORAGE_FULL'
          ? { status: 'UNAVAILABLE', reason: 'STORAGE_FULL' }
          : { status: 'FAILED' },
      );
    }
  };

  /** 삭제 확인을 연달아 눌러도 한 번만 처리한다 (Toast 중복 방지) */
  const deleting = useRef(false);
  const deleteSaved = async () => {
    if (activeFlow?.id !== 'SAVED_DETAIL' || deleting.current) return;
    const { recap } = activeFlow;
    deleting.current = true;
    try {
      await remove({ roomId: recap.roomId, id: recap.id });
      updateFlowFor(recap.id, () => null);
      updateHome(recap.roomId, { tab: 'SAVED' });
      showToast(RECAP_TOAST.deleted);
    } catch {
      updateFlowFor(recap.id, (current) => ({ ...current, dialog: null }) as Flow);
      showToast(RECAP_TOAST.deleteFailed, 'error');
    } finally {
      deleting.current = false;
    }
  };

  /** 흐름을 끝내고 그 채팅방의 S-02 또는 S-03으로 */
  const goHome = (targetRoomId: string, patch: Partial<Omit<HomeState, 'roomId'>> = {}) => {
    setFlow(null);
    updateHome(targetRoomId, { tab: 'CREATE', ...patch });
  };

  const screen: Screen = activeFlow
    ? toScreen(activeFlow)
    : room.status === 'READY'
      ? home.tab === 'SAVED'
        ? { id: 'HOME_SAVED', room, list: saved.list }
        : {
            id: 'HOME_CREATE',
            room,
            selection: home.selection,
            rangeError: home.rangeError,
            savedCount: saved.count,
          }
      : { id: 'ENTRY', room };

  return (
    <ScreenView
      screen={screen}
      actions={{
        retryRoomDetection: retry,
        changeRangeSelection: (selection) => {
          if (roomId) updateHome(roomId, { selection, rangeError: null });
        },
        selectHomeTab: (tab) => {
          if (roomId) updateHome(roomId, { tab });
        },
        retryLoadSavedRecaps: saved.refetch,

        startGeneration: (range) => {
          // 생성 버튼을 연달아 눌러도 수집·생성을 한 번만 시작한다
          if (!roomId || job.current) return;
          updateHome(roomId, { rangeError: null });
          runGeneration(range, roomId);
        },
        cancelGeneration: () => {
          if (activeFlow?.id !== 'GENERATING') return;
          const current = job.current;
          job.current = null;
          current?.cancel();
          goHome(activeFlow.roomId); // 선택한 범위는 그대로 둔다
          showToast(GENERATION_TOAST.canceled);
        },
        retryGeneration: () => {
          if (activeFlow?.id !== 'GENERATING') return;
          // 수집부터 다시 하므로 지금 탭이 그 채팅방이어야 한다
          if (!runGeneration(activeFlow.generation.range, activeFlow.roomId)) {
            goHome(activeFlow.roomId);
            showToast(GENERATION_TOAST.contextChanged);
          }
        },
        reselectRange: () => {
          if (activeFlow?.id !== 'GENERATING') return;
          const { generation } = activeFlow;
          goHome(activeFlow.roomId, {
            rangeError:
              generation.status === 'FAILED' && generation.error.code === 'NO_MESSAGES_IN_RANGE'
                ? 'NO_MESSAGES_IN_RANGE'
                : null,
          });
        },
        leaveGeneration: () => {
          if (activeFlow) goHome(activeFlow.roomId);
        },

        saveRecap: () => void saveResult(),
        viewSavedRecaps: () => {
          if (activeFlow) goHome(activeFlow.roomId, { tab: 'SAVED' });
        },
        copyRecap: () => {
          if (activeFlow?.id === 'RESULT') {
            void copyRecap(activeFlow.recap, { kind: 'created', at: activeFlow.recap.createdAt });
          } else if (activeFlow?.id === 'SAVED_DETAIL') {
            void copyRecap(activeFlow.recap, { kind: 'saved', at: activeFlow.recap.savedAt });
          }
        },
        back: () => {
          if (activeFlow?.id === 'RESULT') {
            if (activeFlow.save.status === 'SAVED') goHome(activeFlow.roomId);
            else setFlow({ ...activeFlow, dialog: 'UNSAVED_EXIT' });
          } else if (activeFlow?.id === 'SAVED_DETAIL') {
            goHome(activeFlow.roomId, { tab: 'SAVED' });
          }
        },
        confirmUnsavedExit: () => {
          if (activeFlow?.id === 'RESULT') goHome(activeFlow.roomId);
        },

        openSavedRecap: (recap) =>
          setFlow({ id: 'SAVED_DETAIL', roomId: recap.roomId, recap, dialog: null }),
        requestDelete: () => {
          if (activeFlow?.id === 'SAVED_DETAIL')
            setFlow({ ...activeFlow, dialog: 'DELETE_CONFIRM' });
        },
        confirmDelete: () => void deleteSaved(),
        closeDialog: () => {
          if (activeFlow && activeFlow.id !== 'GENERATING')
            setFlow({ ...activeFlow, dialog: null } as Flow);
        },
      }}
    />
  );
}

function toScreen(flow: Flow): Screen {
  switch (flow.id) {
    case 'GENERATING':
      return { id: 'GENERATING', generation: flow.generation };
    case 'RESULT':
      return { id: 'RESULT', recap: flow.recap, save: flow.save, dialog: flow.dialog };
    case 'SAVED_DETAIL':
      return { id: 'SAVED_DETAIL', recap: flow.recap, dialog: flow.dialog };
  }
}
