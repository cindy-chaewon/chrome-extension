// 반드시 첫 import: Zod Schema 정의 전에 jitless를 적용한다(MV3 CSP).
import '@/lib/zod-config';

import { type Browser, browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { collectMessages } from '@/features/zeta/collect/collector';
import { createDomChatView } from '@/features/zeta/collect/dom-chat-view';
import { parseMessageRow } from '@/features/zeta/collect/parse-message';
import {
  MESSAGE_ROW_SELECTOR,
  readFrameRoomInfo,
  readPlotTitle,
} from '@/features/zeta/frame-room-info';
import {
  COLLECT_PORT_NAME,
  type CollectEvent,
  CollectRequestSchema,
  type DebugVisibleMessages,
  type FrameRoomInfo,
  PanelRequestSchema,
  SPIKE_PORT_NAME,
  SpikePingSchema,
} from '@/features/zeta/messages';
import { getChatFrameRunId } from '@/features/zeta/zeta-frame';

/**
 * 제타 채팅 iframe(`frame.pingpong.ai/v1/index.html`). warm.html은 경로가 달라 주입되지 않는다.
 * 프레임 찾기 응답, 채팅방 인식 정보(플롯 제목·보이는 메시지의 시각), 개발 빌드의 Port PING/PONG.
 * 자동 스크롤 수집은 Side Panel이 연 Port(COLLECT_PORT_NAME)로만 시작하고, Port가 끊기면 멈춘다.
 * 개발 빌드에서는 지금 그려진 메시지 행의 파싱 결과도 돌려준다(03-3 확인용). 스타일을 주입하지 않는다.
 */
export default defineContentScript({
  matches: ['https://frame.pingpong.ai/v1/index.html*'],
  allFrames: true,
  runAt: 'document_idle',
  main(ctx) {
    const onMessage = (
      message: unknown,
      _sender: unknown,
      sendResponse: (response: FrameRoomInfo | DebugVisibleMessages) => void,
    ) => {
      const request = PanelRequestSchema.safeParse(message);
      if (!request.success) return undefined;
      if (request.data.type === 'GET_FRAME_ROOM_INFO') {
        sendResponse(readFrameRoomInfo(document));
        return undefined;
      }
      if (request.data.type === 'DEBUG_PARSE_VISIBLE_MESSAGES') {
        // 파서 확인은 개발 빌드에서만 답한다(배포 빌드는 본문을 이 경로로 읽지 않는다).
        if (import.meta.env.DEV) sendResponse(parseVisibleMessages());
        return undefined;
      }
      if (request.data.type !== 'CHAT_FRAME_HELLO') return undefined;
      // 답장은 runtime.sendMessage로 보낸다: 받는 쪽이 sender.frameId로 이 프레임을 알 수 있다.
      browser.runtime
        .sendMessage({
          type: 'CHAT_FRAME_HERE',
          nonce: request.data.nonce,
          runId: getChatFrameRunId(location.hash),
          visible: window.innerWidth > 0 && window.innerHeight > 0,
          rowCount: document.querySelectorAll('[data-index][data-key^="message-"]').length,
        })
        .catch(() => undefined);
      return undefined;
    };
    browser.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => browser.runtime.onMessage.removeListener(onMessage));

    // 맨 처음 안내가 보이는 동안 더 오래된 메시지가 보이거나(사용자가 맨 위까지 스크롤, 이전 대화를 더 불러옴)
    // 플롯 제목이 바뀌면 Side Panel에 알린다. 최초 플레이일은 맨 처음 안내가 보일 때만 알 수 있는데,
    // 제타는 이전 대화를 다 불러오기 전에도 안내를 목록 맨 위에 붙여 둔다(2026-12-05 콘솔).
    // 그래서 안내가 처음 보일 때뿐 아니라 가장 오래된 메시지가 더 이른 것으로 바뀔 때도 알린다.
    // 메시지 ID·안내 존재·제목만 확인하고 본문은 읽지 않는다.
    let reportedOldest: number | null = null;
    let plotTitle = readPlotTitle(document);
    let pending: number | undefined;
    const observer = new MutationObserver(() => {
      if (pending !== undefined) return;
      pending = window.setTimeout(() => {
        pending = undefined;
        const info = readFrameRoomInfo(document);
        const oldest = info.firstGuideVisible ? info.oldestVisibleEpochMs : null;
        const olderFound = oldest !== null && (reportedOldest === null || oldest < reportedOldest);
        if (!olderFound && info.plotTitle === plotTitle) return;
        if (olderFound) reportedOldest = oldest;
        plotTitle = info.plotTitle;
        browser.runtime.sendMessage({ type: 'FRAME_ROOM_INFO_CHANGED' }).catch(() => undefined);
      }, 500);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    ctx.onInvalidated(() => {
      observer.disconnect();
      window.clearTimeout(pending);
    });

    // 자동 스크롤 수집: Port 하나에 수집 하나, 프레임에서 한 번에 하나만.
    // 다른 Port가 새로 시작하거나 이 Port가 끊기면 진행 중인 수집을 멈춘다(멈추면 스크롤을 되돌린다).
    let running: AbortController | null = null;
    const onCollectConnect = (port: Browser.runtime.Port) => {
      if (port.name !== COLLECT_PORT_NAME) return;
      const controller = new AbortController();
      let disconnected = false;
      let started = false;
      const post = (event: CollectEvent) => {
        if (!disconnected) port.postMessage(event);
      };
      port.onDisconnect.addListener(() => {
        disconnected = true;
        controller.abort();
      });
      port.onMessage.addListener((message: unknown) => {
        const request = CollectRequestSchema.safeParse(message);
        if (!request.success) return;
        if (request.data.type === 'CANCEL') {
          controller.abort();
          return;
        }
        if (started) return;
        started = true;
        const { sessionId, stopBeforeEpochMs } = request.data;
        running?.abort();
        running = controller;
        const view = createDomChatView(document);
        if (!view) {
          post({ type: 'FAILED', sessionId, reason: 'NO_SCROLLER' });
          return;
        }
        void collectMessages(view, {
          stopBeforeEpochMs,
          signal: controller.signal,
          onProgress: ({ steps, collected }) =>
            post({ type: 'PROGRESS', sessionId, steps, collected }),
        }).then((outcome) => {
          if (running === controller) running = null;
          post({ type: 'RESULT', sessionId, outcome });
        });
      });
    };
    browser.runtime.onConnect.addListener(onCollectConnect);
    ctx.onInvalidated(() => {
      browser.runtime.onConnect.removeListener(onCollectConnect);
      running?.abort();
    });

    // 연결 확인용 PING/PONG은 개발 빌드에만 둔다(배포 번들에서 제거된다).
    if (!import.meta.env.DEV) return;
    const onConnect = (port: Browser.runtime.Port) => {
      if (port.name !== SPIKE_PORT_NAME) return;
      port.onMessage.addListener((message: unknown) => {
        const ping = SpikePingSchema.safeParse(message);
        if (ping.success) port.postMessage({ type: 'PONG', seq: ping.data.seq, at: Date.now() });
      });
    };
    browser.runtime.onConnect.addListener(onConnect);
    ctx.onInvalidated(() => browser.runtime.onConnect.removeListener(onConnect));
  },
});

/** 개발 빌드 전용: 지금 그려진 메시지 행을 화면 순서(오래된 것 → 최신)로 파싱한다 */
function parseVisibleMessages(): DebugVisibleMessages {
  const elements = [...document.querySelectorAll<HTMLElement>(MESSAGE_ROW_SELECTOR)];
  const rows = elements.flatMap((element) => {
    const parsed = parseMessageRow(element);
    return parsed ? [parsed] : [];
  });
  rows.sort((a, b) => a.observedIndex - b.observedIndex);
  return { skippedRows: elements.length - rows.length, rows };
}
