import { FIRST_GUIDE_SELECTOR, MESSAGE_ROW_SELECTOR } from '../frame-room-info';
import { getChatFrameRunId } from '../zeta-frame';
import type { ChatView, ChatWindow } from './collector';
import { parseMessageRow } from './parse-message';

/**
 * 제타 채팅 iframe의 실제 DOM으로 `ChatView`를 만든다 (2026-12-05 콘솔 확인).
 * - 스크롤 영역: 메시지 행의 조상 중 `overflow-y: auto|scroll`인 요소. `flex-col-reverse`라
 *   맨 아래(최신)가 `scrollTop = 0`이고 위로 갈수록 음수다.
 * - 한 단계: 화면 높이의 80%. 다음 화면이 이전 화면과 겹치게 해 빈틈을 확인할 수 있다.
 * - 안정화: 스크롤 후 DOM 변화가 잠잠해질 때까지 기다린다(콘솔 확인에서 500~600ms면 새 행이 그려짐).
 * - 생성 중 표시: `message-loading`. 리롤 메시지의 보이지 않는 슬라이드 안의 것은 빼고 본다(콘솔 확인).
 */
const STEP_RATIO = 0.8;
const SETTLE_QUIET_MS = 300;
const SETTLE_MIN_MS = 250;
const SETTLE_MAX_MS = 2000;
const LOADING_SELECTOR = '[data-testid="message-loading"]';
/** 리롤 메시지의 보이지 않는 다음 슬라이드. 로딩 애니메이션이 늘 들어 있어 생성 중 표시로 보지 않는다 */
const HIDDEN_SLIDE_SELECTOR = '.swiper-slide:not(.swiper-slide-active)';

export function findChatScroller(doc: Document): HTMLElement | null {
  let node = doc.querySelector<HTMLElement>(MESSAGE_ROW_SELECTOR)?.parentElement ?? null;
  const view = doc.defaultView;
  while (node && view) {
    if (/(auto|scroll)/.test(view.getComputedStyle(node).overflowY)) return node;
    node = node.parentElement;
  }
  return null;
}

/** 스크롤 영역을 찾지 못하면 null */
export function createDomChatView(doc: Document): ChatView | null {
  const scroller = findChatScroller(doc);
  if (!scroller) return null;
  const runId = getChatFrameRunId(doc.location.hash);

  return {
    readWindow(): ChatWindow {
      const rows = [...doc.querySelectorAll<HTMLElement>(MESSAGE_ROW_SELECTOR)].flatMap((row) => {
        const parsed = parseMessageRow(row);
        return parsed ? [parsed] : [];
      });
      return {
        rows,
        firstGuideVisible: doc.querySelector(FIRST_GUIDE_SELECTOR) !== null,
        generating: [...doc.querySelectorAll(LOADING_SELECTOR)].some(
          (el) => !el.closest(HIDDEN_SLIDE_SELECTOR),
        ),
      };
    },
    position: () => scroller.scrollTop,
    scrollToBottom() {
      scroller.scrollTop = 0;
    },
    scrollUp() {
      const before = scroller.scrollTop;
      scroller.scrollTop = before - scroller.clientHeight * STEP_RATIO;
      return Math.abs(scroller.scrollTop - before) >= 1;
    },
    restore(position) {
      scroller.scrollTop = position;
    },
    settle: (minMs) => waitForQuiet(scroller, minMs),
    isSameContext: () =>
      scroller.isConnected && getChatFrameRunId(doc.location.hash) === runId && runId !== null,
  };
}

/** 최소 시간을 기다린 뒤, DOM 변화가 일정 시간 없을 때까지(최대 시간까지) 기다린다 */
function waitForQuiet(target: HTMLElement, minMs = SETTLE_MIN_MS): Promise<void> {
  const min = Math.max(minMs, SETTLE_MIN_MS);
  const max = Math.max(SETTLE_MAX_MS, min + SETTLE_MAX_MS);
  return new Promise((resolve) => {
    const startedAt = Date.now();
    let lastChange = startedAt;
    const observer = new MutationObserver(() => {
      lastChange = Date.now();
    });
    observer.observe(target, { childList: true, subtree: true, characterData: true });
    const timer = setInterval(() => {
      const current = Date.now();
      const quiet = current - lastChange >= SETTLE_QUIET_MS && current - startedAt >= min;
      if (quiet || current - startedAt >= max) {
        clearInterval(timer);
        observer.disconnect();
        resolve();
      }
    }, 50);
  });
}
