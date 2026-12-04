import { useCallback, useEffect, useRef, useState } from 'react';
import { type Browser, browser } from 'wxt/browser';
import { getActiveTab } from '@/features/zeta/frame-client';
import { ContentEventSchema } from '@/features/zeta/messages';
import { detectRoom, type RoomDetection } from '@/features/zeta/room-detection';
import { parseZetaLocation } from '@/features/zeta/zeta-url';

const DETECTING: RoomDetection = { room: { status: 'DETECTING' }, connection: null };
/** 탭 이벤트가 몰려 올 때(전환·로딩 완료·경로 변경) 한 번만 인식한다 */
const DEBOUNCE_MS = 150;

/**
 * 이 Side Panel이 열린 창의 현재 탭을 따라가며 채팅방을 인식한다.
 * 탭 전환, 탭 주소 변경·로딩 완료, 제타 SPA 경로 변경, 채팅 프레임 인식 정보 변경 때 다시 인식한다.
 * 늦게 끝난 이전 인식 결과는 버린다(순번 비교).
 */
export function useActiveRoom(): RoomDetection & { retry: () => void } {
  const [detection, setDetection] = useState<RoomDetection>(DETECTING);
  const sequence = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const activeTabId = useRef<number | null>(null);
  const latest = useRef<RoomDetection>(DETECTING);

  const run = useCallback(async () => {
    const current = ++sequence.current;
    const tab = await getActiveTab();
    if (current !== sequence.current) return;
    // 같은 탭의 같은 채팅방을 다시 확인할 때는 화면을 로딩으로 바꾸지 않는다(깜박임 방지)
    const location = parseZetaLocation(tab?.url);
    const previous = latest.current.connection;
    const sameRoom =
      previous !== null &&
      previous.tabId === tab?.id &&
      location.kind === 'ROOM' &&
      location.roomId === previous.roomId;
    if (!sameRoom) {
      latest.current = DETECTING;
      setDetection(DETECTING);
    }
    activeTabId.current = tab?.id ?? null;
    const detected = await detectRoom(tab);
    if (current !== sequence.current) return;
    const result = sameRoom ? keepKnownFirstPlayDate(latest.current, detected) : detected;
    latest.current = result;
    setDetection(result);
  }, []);

  const schedule = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void run(), DEBOUNCE_MS);
  }, [run]);

  useEffect(() => {
    let windowId: number | undefined;
    void browser.windows.getCurrent().then((win) => {
      windowId = win.id;
    });
    void run();

    const onActivated = (info: Browser.tabs.OnActivatedInfo) => {
      if (windowId === undefined || info.windowId === windowId) schedule();
    };
    const onUpdated = (
      _tabId: number,
      change: Browser.tabs.OnUpdatedInfo,
      tab: Browser.tabs.Tab,
    ) => {
      if (!tab.active || (windowId !== undefined && tab.windowId !== windowId)) return;
      if (change.url !== undefined || change.status === 'complete') schedule();
    };
    const onMessage = (message: unknown, sender: Browser.runtime.MessageSender) => {
      const event = ContentEventSchema.safeParse(message);
      if (!event.success || sender.tab?.id !== activeTabId.current) return undefined;
      if (
        event.data.type === 'PAGE_LOCATION_CHANGED' ||
        event.data.type === 'FRAME_ROOM_INFO_CHANGED'
      ) {
        schedule();
      }
      return undefined;
    };

    browser.tabs.onActivated.addListener(onActivated);
    browser.tabs.onUpdated.addListener(onUpdated);
    browser.runtime.onMessage.addListener(onMessage);
    return () => {
      window.clearTimeout(timer.current);
      sequence.current += 1;
      browser.tabs.onActivated.removeListener(onActivated);
      browser.tabs.onUpdated.removeListener(onUpdated);
      browser.runtime.onMessage.removeListener(onMessage);
    };
  }, [run, schedule]);

  return { ...detection, retry: schedule };
}

/**
 * 최초 플레이일은 맨 처음 안내가 보일 때만 알 수 있고, 채팅방마다 바뀌지 않는다.
 * 같은 채팅방을 다시 인식할 때 안내가 화면 밖으로 사라졌어도 이미 알아낸 날짜를 유지한다.
 * 제타는 이전 대화를 다 불러오기 전에도 맨 처음 안내를 보여 주므로, 처음 읽은 날짜가 실제보다 늦을 수 있다.
 * 그래서 알아낸 날짜 중 가장 이른 날짜를 쓴다.
 */
function keepKnownFirstPlayDate(previous: RoomDetection, next: RoomDetection): RoomDetection {
  if (previous.room.status !== 'READY' || next.room.status !== 'READY') return next;
  if (previous.room.roomId !== next.room.roomId) return next;
  const known = previous.room.firstPlayDate;
  const found = next.room.firstPlayDate;
  const earliest = known === null ? found : found === null || known < found ? known : found;
  return { ...next, room: { ...next.room, firstPlayDate: earliest } };
}
