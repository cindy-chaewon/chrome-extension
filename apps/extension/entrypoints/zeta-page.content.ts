// 반드시 첫 import: Zod Schema 정의 전에 jitless를 적용한다(MV3 CSP).
import '@/lib/zod-config';

import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { type PageInfo, PanelRequestSchema } from '@/features/zeta/messages';
import { getChatFrameRunId, isChatFrameUrl } from '@/features/zeta/zeta-frame';

/**
 * 제타 페이지(최상위 프레임). 채팅방 인식에 필요한 정보만 읽는다: 경로와 채팅 iframe의 run 값.
 * 대화 본문과 플롯 제목은 채팅 iframe 안에 있어 chat-frame content script가 읽는다.
 * 스타일을 주입하지 않는다.
 */
export default defineContentScript({
  matches: ['https://zeta-ai.io/*'],
  runAt: 'document_idle',
  main(ctx) {
    const readPageInfo = (): PageInfo => ({
      path: location.pathname,
      chatFrameRunIds: [...document.querySelectorAll('iframe')]
        .filter((frame) => isChatFrameUrl(frame.src))
        .map((frame) => getChatFrameRunId(frame.src))
        .filter((runId): runId is string => runId !== null),
    });

    const onMessage = (
      message: unknown,
      _sender: unknown,
      sendResponse: (response: PageInfo) => void,
    ) => {
      const request = PanelRequestSchema.safeParse(message);
      if (request.success && request.data.type === 'GET_PAGE_INFO') {
        sendResponse(readPageInfo());
      }
      return undefined;
    };
    browser.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => browser.runtime.onMessage.removeListener(onMessage));

    // 제타는 SPA라 채팅방을 옮겨도 페이지가 다시 로드되지 않는다. 열린 Side Panel에 알린다.
    ctx.addEventListener(window, 'wxt:locationchange', () => {
      browser.runtime
        .sendMessage({ type: 'PAGE_LOCATION_CHANGED', path: location.pathname })
        // 받을 Side Panel이 없으면 실패한다. 정상이다.
        .catch(() => undefined);
    });
  },
});
