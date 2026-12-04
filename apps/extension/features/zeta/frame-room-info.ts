import { toKstDate } from '@previously-on/shared';
import { type RoomContext, UNKNOWN_PLOT_TITLE } from '@/features/room/room-context';
import { messageTimeFromKey } from './collect/message-id';
import type { FrameRoomInfo } from './messages';
import { getChatFrameRunId } from './zeta-frame';

/**
 * 채팅 iframe 안에서 채팅방 인식 정보를 읽는다 (2026-12-05 콘솔 확인 구조).
 * - 플롯 제목: iframe 헤더의 `span.title16`
 * - 메시지 행: `[data-index][data-key^="message-"]`, 맨 처음 안내 `[data-key="first-guide"]`
 * 대화 본문은 읽지 않는다.
 */
export const MESSAGE_ROW_SELECTOR = '[data-index][data-key^="message-"]';
export const FIRST_GUIDE_SELECTOR = '[data-key="first-guide"]';
const PLOT_TITLE_SELECTORS = ['[data-testid="chat-header-profile"] .title16', 'header .title16'];

export function readFrameRoomInfo(doc: Document, now: number = Date.now()): FrameRoomInfo {
  const keys = [...doc.querySelectorAll<HTMLElement>(MESSAGE_ROW_SELECTOR)].map(
    (row) => row.dataset.key ?? '',
  );
  const times = keys.map((key) => messageTimeFromKey(key, now));
  const okTimes = times.flatMap((time) => (time.status === 'OK' ? [time.epochMs] : []));
  return {
    runId: getChatFrameRunId(doc.location?.hash ?? ''),
    plotTitle: readPlotTitle(doc),
    visibleMessageCount: keys.length,
    visibleTimesParsed: keys.length > 0 && okTimes.length === keys.length,
    firstGuideVisible: doc.querySelector(FIRST_GUIDE_SELECTOR) !== null,
    oldestVisibleEpochMs: okTimes.length > 0 ? Math.min(...okTimes) : null,
  };
}

export function readPlotTitle(doc: Document): string | null {
  for (const selector of PLOT_TITLE_SELECTORS) {
    const text = doc.querySelector(selector)?.textContent?.trim();
    if (text) return text;
  }
  return null;
}

/**
 * 인식 정보 → S-02 진입 상태.
 * - 날짜 선택(F-13): 그려진 메시지가 있고 모든 ID에서 시각을 복원하면 AVAILABLE
 * - 최초 플레이일(F-14): 맨 처음 안내가 보일 때만(가장 오래된 메시지가 그려져 있을 때) 알 수 있다
 */
export function toReadyRoom(
  roomId: string,
  info: FrameRoomInfo,
): Extract<RoomContext, { status: 'READY' }> {
  return {
    status: 'READY',
    roomId,
    plotTitle: info.plotTitle && info.plotTitle !== UNKNOWN_PLOT_TITLE ? info.plotTitle : null,
    dateSelection: info.visibleTimesParsed ? 'AVAILABLE' : 'UNAVAILABLE',
    firstPlayDate:
      info.firstGuideVisible && info.oldestVisibleEpochMs !== null
        ? toKstDate(new Date(info.oldestVisibleEpochMs))
        : null,
  };
}
