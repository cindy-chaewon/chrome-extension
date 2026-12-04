import { useState } from 'react';
import type { RangeSelection } from '@/features/range/range-selection';
import { useActiveRoom } from '@/hooks/use-active-room';
import { pendingActions } from './pending-actions';
import type { Screen } from './screen';
import { ScreenView } from './screen-view';

const DEFAULT_SELECTION: RangeSelection = { mode: 'ALL' };

/**
 * 실제 앱 (Phase 03-2): 현재 탭의 채팅방 인식 결과로 S-01 · S-02를 보여 준다.
 * 지난 이야기 만들기·저장한 이야기 탭은 기능 통합(Phase 05)에서 연결한다.
 */
export function LiveApp() {
  const { room, retry } = useActiveRoom();
  // 범위 선택은 채팅방 단위다. 다른 채팅방이 인식되면 처음 값(처음부터 지금까지)으로 돌아간다.
  const [picked, setPicked] = useState<{ roomId: string; selection: RangeSelection } | null>(null);
  const roomId = room.status === 'READY' ? room.roomId : null;
  const selection = picked && picked.roomId === roomId ? picked.selection : DEFAULT_SELECTION;

  const screen: Screen =
    room.status === 'READY'
      ? { id: 'HOME_CREATE', room, selection, rangeError: null, savedCount: null }
      : { id: 'ENTRY', room };

  return (
    <ScreenView
      screen={screen}
      actions={{
        ...pendingActions,
        retryRoomDetection: retry,
        changeRangeSelection: (next) => {
          if (roomId) setPicked({ roomId, selection: next });
        },
      }}
    />
  );
}
