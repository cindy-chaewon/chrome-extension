import { describe, expect, it } from 'vitest';
import { type ChatView, type ChatWindow, collectMessages } from './collector';
import type { ParsedMessageRow } from './parse-message';

/**
 * 가짜 가상 스크롤 채팅창. 메시지 n(1 = 가장 오래됨)의 ID 숫자는 n이 클수록 작다(= 최신).
 * 맨 아래가 위치 0이고 위로 갈수록 음수다(제타의 flex-col-reverse와 같은 방향).
 * `loaded`보다 오래된 메시지는 맨 위에 닿은 뒤에 불러오며, 그러면 행 index가 밀린다.
 * 제타처럼 맨 처음 안내는 다 불러오기 전에도 불러온 목록 맨 위(index 0)에 붙어 있다(2026-12-05 콘솔).
 */
const BASE_ID = 8_203_690_000_000;
const idOf = (n: number) => BASE_ID - n * 60_000;
const epochOf = (n: number) => 10 ** 13 - idOf(n);

function message(n: number, observedIndex: number): ParsedMessageRow {
  return {
    messageId: `message-MESSAGE-${idOf(n)}-k${n}`,
    observedIndex,
    time: { status: 'OK', epochMs: epochOf(n), source: 'MESSAGE_ID_RULE' },
    blocks: [
      { role: 'CHARACTER', speaker: 'A', paragraphs: [{ kind: 'DIALOGUE', text: `m${n}` }] },
    ],
    hasUnparsedContent: false,
  };
}

interface FakeOptions {
  total: number;
  windowSize?: number;
  stepRows?: number;
  /** 처음에 불러와 있는 최신 메시지 수 (기본: 전부) */
  loaded?: number;
  /** 맨 위에 닿았을 때 한 번에 더 불러오는 수 */
  pageSize?: number;
  /** 맨 위에 닿아도 더 불러오지 않음 (네트워크 문제 등) */
  stopLoading?: boolean;
  /** 맨 처음 안내 행이 아예 없음 */
  noGuide?: boolean;
  generating?: boolean;
  /** n번째 scrollUp 뒤에 맨 아래에 새 메시지 추가 */
  newMessageAfterStep?: number;
  /** n번째 scrollUp 뒤에 다른 채팅방으로 바뀜 */
  contextChangeAfterStep?: number;
  startOffset?: number;
}

function fakeView(o: FakeOptions) {
  const windowSize = o.windowSize ?? 15;
  const stepRows = o.stepRows ?? 8;
  let total = o.total;
  let loaded = Math.min(o.loaded ?? total, total);
  let offset = o.startOffset ?? 0; // 맨 아래에서 몇 행 위인지
  let scrolls = 0;
  let sameContext = true;
  const log = { scrolls: 0, restoredTo: null as number | null };

  /** 불러온 목록: index 0 = 맨 처음 안내, 그다음 불러온 것 중 오래된 메시지부터 */
  const list = () => {
    const first = total - loaded + 1;
    const messages = Array.from({ length: loaded }, (_, i) => first + i);
    return { guide: !o.noGuide, messages };
  };
  const rowCount = () => {
    const { guide, messages } = list();
    return messages.length + (guide ? 1 : 0);
  };
  const maxOffset = () => Math.max(0, rowCount() - windowSize);

  const view: ChatView = {
    readWindow(): ChatWindow {
      const { guide, messages } = list();
      const indexBase = guide ? 1 : 0;
      const bottomIndex = rowCount() - 1 - offset;
      const topIndex = Math.max(0, bottomIndex - windowSize + 1);
      const rows: ParsedMessageRow[] = [];
      for (let index = topIndex; index <= bottomIndex; index += 1) {
        const n = messages[index - indexBase];
        if (n !== undefined) rows.push(message(n, index));
      }
      return {
        rows,
        firstGuideVisible: guide && topIndex === 0,
        generating: o.generating ?? false,
      };
    },
    position: () => -offset * 100,
    scrollToBottom() {
      offset = 0;
    },
    scrollUp() {
      scrolls += 1;
      log.scrolls = scrolls;
      if (scrolls === o.newMessageAfterStep) {
        total += 1;
        loaded += 1;
        offset += 1; // 위쪽 화면은 그대로 유지된다
      }
      if (scrolls === o.contextChangeAfterStep) sameContext = false;
      const before = offset;
      offset = Math.min(maxOffset(), offset + stepRows);
      if (offset === before && loaded < total && !o.stopLoading) {
        // 맨 위: 이전 대화를 더 불러온다. 행 index가 밀리고 화면은 그 자리에 머문다
        loaded = Math.min(total, loaded + (o.pageSize ?? 20));
      }
      return offset !== before;
    },
    restore(position) {
      log.restoredTo = position;
      offset = -position / 100;
    },
    settle: async () => undefined,
    isSameContext: () => sameContext,
  };
  return { view, log };
}

const texts = (rows: ParsedMessageRow[]) => rows.map((row) => row.blocks[0]?.paragraphs[0]?.text);
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `m${from + i}`);

describe('collectMessages', () => {
  it('전체: 맨 처음 안내까지 올라가 모든 메시지를 오래된 순서로 모으고 원래 위치로 돌린다', async () => {
    const { view, log } = fakeView({ total: 31, startOffset: 5 });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: null });

    expect(outcome.status).toBe('DONE');
    expect(outcome.stopReason).toBe('REACHED_FIRST_GUIDE');
    expect(texts(outcome.messages)).toEqual(range(1, 31));
    expect(outcome.evidence).toEqual({
      startBoundary: 'CONFIRMED',
      endBoundary: 'CONFIRMED',
      continuity: 'CONFIRMED',
    });
    expect(log.restoredTo).toBe(-500);
    expect(outcome.stats.restored).toBe(true);
  });

  it('짧은 대화: 스크롤 없이 맨 처음 안내가 보이면 바로 끝난다', async () => {
    const { view, log } = fakeView({ total: 5 });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: null });
    expect(outcome.stopReason).toBe('REACHED_FIRST_GUIDE');
    expect(texts(outcome.messages)).toEqual(range(1, 5));
    expect(log.scrolls).toBe(2); // 맨 위에서 이전 대화가 더 없는지 두 번 확인
  });

  it('맨 위에서 이전 대화를 불러와 행 index가 밀려도 ID 순서로 빠짐없이 모은다', async () => {
    const { view } = fakeView({ total: 100, loaded: 30, pageSize: 25 });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: null });
    expect(outcome.stopReason).toBe('REACHED_FIRST_GUIDE');
    expect(texts(outcome.messages)).toEqual(range(1, 100));
    expect(outcome.evidence.continuity).toBe('CONFIRMED');
  });

  it('맨 처음 안내가 보여도 맨 위에서 이전 대화를 더 불러오면 계속 올라간다 (제타: 처음 31개만 불러옴)', async () => {
    const { view } = fakeView({ total: 43, loaded: 31, pageSize: 12 });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: null });
    expect(outcome.stopReason).toBe('REACHED_FIRST_GUIDE');
    expect(texts(outcome.messages)).toEqual(range(1, 43));
  });

  it('직접 날짜: 시작 시각보다 이른 메시지를 확인하면 맨 처음까지 가지 않고 멈춘다', async () => {
    const { view } = fakeView({ total: 200 });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: epochOf(150) });
    expect(outcome.stopReason).toBe('REACHED_RANGE_START');
    expect(outcome.evidence.startBoundary).toBe('CONFIRMED');
    const collected = texts(outcome.messages);
    expect(collected).toContain('m149');
    expect(collected).not.toContain('m1');
    expect(collected.slice(-51)).toEqual(range(150, 200));
  });

  it('맨 위에서 맨 처음 안내 없이 더 올라가지 않으면 시작 경계 MISSING으로 멈춘다', async () => {
    const { view } = fakeView({ total: 100, loaded: 30, stopLoading: true, noGuide: true });
    const outcome = await collectMessages(view, {
      stopBeforeEpochMs: null,
      limits: { stuckRetries: 2 },
    });
    expect(outcome.stopReason).toBe('STUCK');
    expect(outcome.evidence.startBoundary).toBe('MISSING');
    expect(outcome.messages).toHaveLength(30);
  });

  it('한 번에 화면보다 많이 올라가 화면끼리 겹치지 않으면 빈틈(continuity MISSING)', async () => {
    const { view } = fakeView({ total: 60, windowSize: 10, stepRows: 15 });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: null });
    expect(outcome.evidence.continuity).toBe('MISSING');
  });

  it('수집 중 맨 아래에 새로 생긴 메시지는 넣지 않는다', async () => {
    const { view } = fakeView({ total: 40, newMessageAfterStep: 1 });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: null });
    expect(texts(outcome.messages)).toEqual(range(1, 40));
  });

  it('응답 생성 중이면 끝 경계 UNKNOWN', async () => {
    const { view } = fakeView({ total: 10, generating: true });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: null });
    expect(outcome.evidence.endBoundary).toBe('UNKNOWN');
  });

  it('취소하면 멈추고 원래 위치로 돌린다', async () => {
    const { view, log } = fakeView({ total: 300, startOffset: 3 });
    const controller = new AbortController();
    const outcome = await collectMessages(view, {
      stopBeforeEpochMs: null,
      signal: controller.signal,
      onProgress: ({ steps }) => {
        if (steps === 2) controller.abort();
      },
    });
    expect(outcome.status).toBe('CANCELLED');
    expect(outcome.evidence.startBoundary).toBe('UNKNOWN');
    expect(log.restoredTo).toBe(-300);
  });

  it('채팅방이 바뀌면 멈추고, 다른 화면이므로 스크롤을 되돌리지 않는다', async () => {
    const { view, log } = fakeView({ total: 300, contextChangeAfterStep: 2 });
    const outcome = await collectMessages(view, { stopBeforeEpochMs: null });
    expect(outcome.status).toBe('ABORTED_CONTEXT_CHANGED');
    expect(log.restoredTo).toBeNull();
    expect(outcome.stats.restored).toBe(false);
  });

  it('상한(스크롤 횟수)을 넘으면 시작 경계 MISSING', async () => {
    const { view } = fakeView({ total: 300 });
    const outcome = await collectMessages(view, {
      stopBeforeEpochMs: null,
      limits: { maxSteps: 3 },
    });
    expect(outcome.stopReason).toBe('LIMIT_STEPS');
    expect(outcome.evidence.startBoundary).toBe('MISSING');
  });
});
