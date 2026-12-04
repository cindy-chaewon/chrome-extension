import type { Browser } from 'wxt/browser';
import type { RoomContext } from '@/features/room/room-context';
import { type ChatFrameRef, findChatFrames, getFrameRoomInfo, getPageInfo } from './frame-client';
import { toReadyRoom } from './frame-room-info';
import { getRoomIdFromPath, parseZetaLocation } from './zeta-url';

/** 인식된 채팅방과 통신할 채팅 프레임. 수집(03-4)은 이 프레임하고만 주고받는다 */
export interface RoomConnection {
  tabId: number;
  roomId: string;
  frame: ChatFrameRef;
}

export interface RoomDetection {
  room: RoomContext;
  connection: RoomConnection | null;
}

/** 채팅 iframe이 아직 로드 중일 수 있어 잠시 간격을 두고 다시 찾는다 */
const FRAME_RETRY_DELAYS_MS = [0, 700, 1500];

const failed = (): RoomDetection => ({ room: { status: 'FAILED' }, connection: null });

/**
 * 현재 탭 → 채팅방 인식 (S-01-A~D, S-02 진입).
 * 인식에 필요한 정보(경로, 채팅 iframe, 플롯 제목, 보이는 메시지의 시각)만 읽고 대화 본문은 읽지 않는다.
 */
export async function detectRoom(tab: Browser.tabs.Tab | null): Promise<RoomDetection> {
  const location = parseZetaLocation(tab?.url);
  if (location.kind === 'NOT_ZETA') return { room: { status: 'NOT_ZETA' }, connection: null };
  if (location.kind === 'NOT_IN_ROOM') {
    return { room: { status: 'NOT_IN_ROOM' }, connection: null };
  }
  const tabId = tab?.id;
  if (tabId === undefined) return failed();

  // Content Script가 없으면(설치 전에 열린 탭 등) 응답이 없다 → 다시 시도(새로고침 필요)
  const page = await getPageInfo(tabId);
  if (!page) return failed();
  // SPA 이동 직후에는 페이지가 아는 경로가 더 최신일 수 있다
  const roomId = getRoomIdFromPath(page.path) ?? location.roomId;

  for (const delay of FRAME_RETRY_DELAYS_MS) {
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    const frames = await findChatFrames(tabId);
    const frame = frames.find(
      (candidate) =>
        candidate.visible &&
        candidate.runId !== null &&
        page.chatFrameRunIds.includes(candidate.runId),
    );
    if (!frame) continue;
    const info = await getFrameRoomInfo(tabId, frame.frameId);
    if (!info) continue;
    return { room: toReadyRoom(roomId, info), connection: { tabId, roomId, frame } };
  }
  return failed();
}
