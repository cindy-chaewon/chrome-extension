import type { GeneratedRecap, SavedRecap } from '@previously-on/shared';
import type { RangeSelection, RangeSelectionErrorCode } from '@/features/range/range-selection';
import type { GenerationState, SavedListState, SaveState } from '@/features/recap/recap-states';
import type { RoomContext } from '@/features/room/room-context';

/**
 * Side Panel 화면 상태 (DECISIONS D-18: 라우터 없이 React state의 discriminated union).
 * 각 화면에 필요한 데이터를 함께 담는다. 모달은 해당 화면 상태의 dialog 필드로 표현한다.
 */
export type Screen =
  /** S-01 서비스 진입 (READY가 아닌 RoomContext) */
  | { id: 'ENTRY'; room: Exclude<RoomContext, { status: 'READY' }> }
  /** S-02 메인(만들기) */
  | {
      id: 'HOME_CREATE';
      room: Extract<RoomContext, { status: 'READY' }>;
      selection: RangeSelection;
      /** 수집 결과 등으로 S-02에 돌아와 표시할 범위 오류 */
      rangeError: RangeSelectionErrorCode | null;
      /** 탭에 표시할 현재 채팅방의 저장한 이야기 개수 (F-11). 아직 모르면 null */
      savedCount: number | null;
    }
  /** S-03 메인(저장한 이야기) */
  | { id: 'HOME_SAVED'; room: Extract<RoomContext, { status: 'READY' }>; list: SavedListState }
  /** S-05 생성 진행 */
  | { id: 'GENERATING'; generation: GenerationState }
  /** S-06 새로 생성한 이야기. M-03은 미저장 상태에서 뒤로가기 시 */
  | {
      id: 'RESULT';
      recap: GeneratedRecap;
      save: SaveState;
      dialog: 'UNSAVED_EXIT' | null;
    }
  /** S-07 저장한 이야기 상세. M-02는 삭제 확인 */
  | { id: 'SAVED_DETAIL'; recap: SavedRecap; dialog: 'DELETE_CONFIRM' | null };

export type ScreenId = Screen['id'];
