import type { RoomContext } from '@/features/room/room-context';
import { MOCK_PLOT_TITLE, MOCK_ROOM_ID } from './recaps';

/** S-01 진입 상태와 S-02 진입 조건 Mock (개발·테스트 전용) */

export const roomNotZeta: RoomContext = { status: 'NOT_ZETA' };
export const roomNotInRoom: RoomContext = { status: 'NOT_IN_ROOM' };
export const roomDetecting: RoomContext = { status: 'DETECTING' };
export const roomFailed: RoomContext = { status: 'FAILED' };

/** S-01-A~D */
export const entryRoomContexts = [roomNotZeta, roomNotInRoom, roomDetecting, roomFailed] as const;

export const roomReady = {
  status: 'READY',
  roomId: MOCK_ROOM_ID,
  plotTitle: MOCK_PLOT_TITLE,
  dateSelection: 'AVAILABLE',
  firstPlayDate: '2026-11-17',
} as const satisfies RoomContext;

/** 플롯 제목을 가져오지 못함 → '현재 채팅방' */
export const roomReadyWithoutTitle = {
  ...roomReady,
  plotTitle: null,
} as const satisfies RoomContext;

/** 메시지 날짜를 확인할 수 없음 → 직접 날짜 선택 비활성 */
export const roomReadyDateUnavailable = {
  ...roomReady,
  dateSelection: 'UNAVAILABLE',
  firstPlayDate: null,
} as const satisfies RoomContext;
