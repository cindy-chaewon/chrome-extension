import { type Browser, browser } from 'wxt/browser';
import type { z } from 'zod';
import {
  COLLECT_PORT_NAME,
  CollectEventSchema,
  type CollectOutcomeSchema,
  ContentEventSchema,
  type DebugVisibleMessages,
  DebugVisibleMessagesSchema,
  type FrameRoomInfo,
  FrameRoomInfoSchema,
  type PageInfo,
  PageInfoSchema,
} from './messages';

/** Side Panel 쪽 제타 프레임 통신. Service Worker를 거치지 않는다 (DECISIONS D-25). */

export interface ChatFrameRef {
  frameId: number;
  /** 프레임 문서가 바뀌면 달라진다. 같은 문서인지 확인할 때 쓴다 */
  documentId: string | null;
  runId: string | null;
  visible: boolean;
  rowCount: number;
}

/** 이 Side Panel이 열린 창의 현재 탭. URL은 host 권한이 있는 제타 탭에서만 보인다 */
export async function getActiveTab(): Promise<Browser.tabs.Tab | null> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

/** 제타 페이지(top 프레임)의 경로와 채팅 iframe run 값. Content Script가 없으면 null */
export async function getPageInfo(tabId: number): Promise<PageInfo | null> {
  try {
    const response: unknown = await browser.tabs.sendMessage(
      tabId,
      { type: 'GET_PAGE_INFO' },
      { frameId: 0 },
    );
    const parsed = PageInfoSchema.safeParse(response);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * 탭의 모든 프레임에 HELLO를 보내고 waitMs 동안 채팅 프레임의 답을 모은다.
 * 답은 runtime.sendMessage로 오므로 sender.frameId·documentId로 프레임을 정확히 안다.
 */
export async function findChatFrames(tabId: number, waitMs = 500): Promise<ChatFrameRef[]> {
  const nonce = crypto.randomUUID();
  const frames = new Map<number, ChatFrameRef>();
  const onMessage = (message: unknown, sender: Browser.runtime.MessageSender) => {
    const event = ContentEventSchema.safeParse(message);
    if (!event.success || event.data.type !== 'CHAT_FRAME_HERE') return undefined;
    if (event.data.nonce !== nonce || sender.tab?.id !== tabId || sender.frameId === undefined) {
      return undefined;
    }
    frames.set(sender.frameId, {
      frameId: sender.frameId,
      documentId: sender.documentId ?? null,
      runId: event.data.runId,
      visible: event.data.visible,
      rowCount: event.data.rowCount,
    });
    return undefined;
  };
  browser.runtime.onMessage.addListener(onMessage);
  try {
    // 응답하는 프레임이 없어도(제타가 아닌 탭 등) 오류가 날 수 있다. 무시하고 기다린다.
    await browser.tabs
      .sendMessage(tabId, { type: 'CHAT_FRAME_HELLO', nonce })
      .catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  } finally {
    browser.runtime.onMessage.removeListener(onMessage);
  }
  return [...frames.values()];
}

/** 채팅 프레임의 채팅방 인식 정보. 응답이 없거나 형식이 다르면 null */
export async function getFrameRoomInfo(
  tabId: number,
  frameId: number,
): Promise<FrameRoomInfo | null> {
  try {
    const response: unknown = await browser.tabs.sendMessage(
      tabId,
      { type: 'GET_FRAME_ROOM_INFO' },
      { frameId },
    );
    const parsed = FrameRoomInfoSchema.safeParse(response);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** 개발 빌드 전용(03-3 파서 확인): 채팅 프레임에 그려진 메시지 행의 파싱 결과 */
export async function debugParseVisibleMessages(
  tabId: number,
  frameId: number,
): Promise<DebugVisibleMessages | null> {
  try {
    const response: unknown = await browser.tabs.sendMessage(
      tabId,
      { type: 'DEBUG_PARSE_VISIBLE_MESSAGES' },
      { frameId },
    );
    const parsed = DebugVisibleMessagesSchema.safeParse(response);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export type FrameCollectOutcome = z.infer<typeof CollectOutcomeSchema>;

export type FrameCollectResult =
  | { status: 'RESULT'; outcome: FrameCollectOutcome }
  /** NO_SCROLLER: 채팅창 스크롤 영역 없음. DISCONNECTED: 결과 전에 프레임이 사라짐(새로고침·이동 등) */
  | { status: 'FAILED'; reason: 'NO_SCROLLER' | 'DISCONNECTED' }
  /** 이쪽에서 cancel()함. 프레임은 결과를 보내지 않는다 */
  | { status: 'CANCELLED' };

export interface FrameCollection {
  result: Promise<FrameCollectResult>;
  /** 수집을 멈춘다. 프레임은 스크롤을 되돌리고, 이 수집의 늦은 결과는 버린다 */
  cancel(): void;
}

/**
 * 채팅 프레임에 Port를 열어 자동 스크롤 수집을 시작한다.
 * 세션 ID가 다른 응답은 버린다. 취소하면 Port를 끊어 프레임이 멈추게 한다.
 */
export function startFrameCollection(
  tabId: number,
  frameId: number,
  options: {
    stopBeforeEpochMs: number | null;
    onProgress?: (progress: { steps: number; collected: number }) => void;
  },
): FrameCollection {
  const sessionId = crypto.randomUUID();
  const port = browser.tabs.connect(tabId, { frameId, name: COLLECT_PORT_NAME });
  let settled = false;
  let resolveResult: (result: FrameCollectResult) => void = () => undefined;
  const result = new Promise<FrameCollectResult>((resolve) => {
    resolveResult = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
  });

  port.onMessage.addListener((message: unknown) => {
    const event = CollectEventSchema.safeParse(message);
    if (!event.success || event.data.sessionId !== sessionId || settled) return;
    if (event.data.type === 'PROGRESS') {
      options.onProgress?.({ steps: event.data.steps, collected: event.data.collected });
      return;
    }
    if (event.data.type === 'RESULT') {
      resolveResult({ status: 'RESULT', outcome: event.data.outcome });
    } else {
      resolveResult({ status: 'FAILED', reason: event.data.reason });
    }
    port.disconnect();
  });
  port.onDisconnect.addListener(() => resolveResult({ status: 'FAILED', reason: 'DISCONNECTED' }));
  port.postMessage({ type: 'START', sessionId, stopBeforeEpochMs: options.stopBeforeEpochMs });

  return {
    result,
    cancel() {
      if (settled) return;
      resolveResult({ status: 'CANCELLED' });
      port.disconnect();
    },
  };
}
