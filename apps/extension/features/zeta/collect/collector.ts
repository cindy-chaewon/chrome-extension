import { parseMessageKey } from './message-id';
import type { ParsedMessageRow } from './parse-message';

/**
 * 자동 스크롤 수집 (기술 문서 §2 수집 알고리즘, 2026-12-05 콘솔 확인 동작).
 *
 * 1. 맨 아래(최신)로 내려 지금까지의 마지막 메시지를 기준점으로 잡는다. 이후 새로 생긴 메시지는 넣지 않는다.
 * 2. 화면 높이의 일부씩 위로 스크롤하며, DOM이 잠잠해지면 그려진 행을 읽어 messageId로 모은다.
 * 3. 각 화면이 이전 화면과 겹치는지(빈틈), 화면 안 행 순서와 ID 순서가 맞는지 기록한다.
 * 4. 시작일 이전 메시지를 확인하면(직접 날짜) 멈춘다. 전체는 맨 위에 닿은 뒤 이전 대화를 더 불러오지
 *    않을 때까지 기다리고, 그때 맨 처음 안내가 있으면 멈춘다. 제타는 처음에 최근 메시지 일부만 불러오고
 *    맨 위에 닿으면 이전 메시지를 더 불러오는데, 맨 처음 안내는 그 전에도 목록 맨 위에 붙어 있다
 *    (2026-12-05 콘솔: 31개 → 맨 위에서 1.5초 안에 43개). 그래서 안내만 보고 멈추지 않는다.
 *    맨 위에서 안내 없이 멈췄거나 상한을 넘으면 시작 경계를 확인하지 못한 것으로 멈춘다.
 * 5. 끝나면(완료·실패·취소 모두) 같은 채팅 프레임일 때만 원래 스크롤 위치로 돌린다.
 *
 * 화면 조작은 `ChatView`로 분리했다. 실제 DOM 구현은 `dom-chat-view.ts`, 테스트는 가짜 가상 스크롤을 쓴다.
 * 대화 순서는 `data-index`가 아니라 메시지 ID(클수록 과거)로 정한다. 이전 대화를 더 불러오면 index가 밀릴 수 있다.
 */

export interface ChatWindow {
  /** 지금 그려진 메시지 행 */
  rows: ParsedMessageRow[];
  /** 맨 처음 안내 행이 그려져 있는지 */
  firstGuideVisible: boolean;
  /** 응답 생성 중 표시가 있는지 (마지막 메시지가 아직 바뀌는 중) */
  generating: boolean;
}

export interface ChatView {
  readWindow(): ChatWindow;
  /** 복원에 쓸 스크롤 위치 */
  position(): number;
  scrollToBottom(): void;
  /** 한 단계 위로. 실제로 움직였는지 돌려준다 */
  scrollUp(): boolean;
  restore(position: number): void;
  /** 스크롤 후 가상 목록이 다시 그려질 때까지 기다린다. minMs: 최소한 기다릴 시간 */
  settle(minMs?: number): Promise<void>;
  /** 수집을 시작한 채팅 프레임 문서·채팅방 그대로인지 */
  isSameContext(): boolean;
}

export type Evidence = 'CONFIRMED' | 'MISSING' | 'UNKNOWN';

export type CollectStopReason =
  | 'REACHED_FIRST_GUIDE'
  | 'REACHED_RANGE_START'
  | 'STUCK'
  | 'LIMIT_STEPS'
  | 'LIMIT_TIME'
  | 'LIMIT_MESSAGES'
  | 'CANCELLED'
  | 'CONTEXT_CHANGED';

export interface CollectOutcome {
  status: 'DONE' | 'CANCELLED' | 'ABORTED_CONTEXT_CHANGED';
  stopReason: CollectStopReason;
  /** 오래된 것 → 최신. 기준점 이후 새 메시지는 뺐다. 범위 필터 전 전체 수집분 */
  messages: ParsedMessageRow[];
  evidence: {
    /** 시작 경계: 맨 처음 안내 또는 시작일 이전 메시지에 도달했는지 */
    startBoundary: Evidence;
    /** 끝 경계: 맨 아래에서 최신 메시지를 확인했는지 (응답 생성 중이면 UNKNOWN) */
    endBoundary: Evidence;
    /** 화면끼리 빈틈 없이 이어졌는지, 행 순서와 ID 순서가 맞는지 */
    continuity: Evidence;
  };
  /** 같은 메시지를 다시 읽었을 때 내용이 달라진 적이 있는지 */
  contentChanged: boolean;
  stats: { steps: number; durationMs: number; restored: boolean; newAfterStart: number };
}

export interface CollectOptions {
  /** 직접 날짜 선택: 이 시각(시작일 KST 00:00)보다 이른 메시지를 확인하면 멈춘다. 전체는 null */
  stopBeforeEpochMs: number | null;
  signal?: AbortSignal;
  onProgress?: (progress: { steps: number; collected: number }) => void;
  limits?: Partial<CollectLimits>;
  now?: () => number;
}

export interface CollectLimits {
  maxSteps: number;
  maxDurationMs: number;
  maxMessages: number;
  /** 맨 위에서 맨 처음 안내 없이 더 올라가지 않을 때, 이전 대화를 불러오길 기다리는 횟수 */
  stuckRetries: number;
  /** 맨 처음 안내가 보이는 맨 위에서, 이전 대화가 더 생기지 않는지 확인하는 횟수 */
  topConfirmations: number;
  /** 맨 위에서 한 번 기다리는 시간 (콘솔 확인: 이전 대화가 1.5초 안에 들어옴) */
  topWaitMs: number;
}

export const DEFAULT_COLLECT_LIMITS: CollectLimits = {
  maxSteps: 1500,
  maxDurationMs: 5 * 60 * 1000,
  maxMessages: 5000,
  stuckRetries: 4,
  topConfirmations: 2,
  topWaitMs: 1500,
};

export async function collectMessages(
  view: ChatView,
  options: CollectOptions,
): Promise<CollectOutcome> {
  const limits = { ...DEFAULT_COLLECT_LIMITS, ...options.limits };
  const now = options.now ?? Date.now;
  const startedAt = now();
  const savedPosition = view.position();

  const collected = new Map<string, { row: ParsedMessageRow; idNumber: number; text: string }>();
  let continuity: Evidence = 'CONFIRMED';
  let contentChanged = false;
  let newAfterStart = 0;
  let steps = 0;
  /** 기준점: 시작 시 맨 아래에서 본 가장 최신 메시지의 ID 숫자(작을수록 최신) */
  let anchorIdNumber: number | null = null;
  let previousIds = new Set<string>();

  /** 지금 화면을 읽어 모은다. 이 화면에서 처음 본 메시지 수를 돌려준다 */
  const absorb = (screen: ChatWindow): number => {
    const rows = screen.rows
      .map((row) => ({ row, idNumber: parseMessageKey(row.messageId)?.idNumber }))
      .filter(
        (item): item is { row: ParsedMessageRow; idNumber: number } => item.idNumber !== undefined,
      )
      .sort((a, b) => a.row.observedIndex - b.row.observedIndex);

    // 화면 안에서 index가 커질수록(아래로 갈수록) ID 숫자는 작아져야(최신) 한다
    for (let i = 1; i < rows.length; i += 1) {
      const prev = rows[i - 1];
      const current = rows[i];
      if (prev && current && !(current.idNumber < prev.idNumber))
        continuity = worse(continuity, 'UNKNOWN');
    }

    const ids = new Set(rows.map((item) => item.row.messageId));
    // 이전 화면과 하나도 겹치지 않으면 그 사이를 건너뛰었을 수 있다
    if (previousIds.size > 0 && rows.length > 0 && ![...ids].some((id) => previousIds.has(id))) {
      continuity = worse(continuity, 'MISSING');
    }
    if (rows.length > 0) previousIds = ids;

    let added = 0;
    for (const item of rows) {
      if (anchorIdNumber !== null && item.idNumber < anchorIdNumber) {
        if (!collected.has(item.row.messageId)) newAfterStart += 1;
        continue;
      }
      const text = JSON.stringify(item.row.blocks);
      const known = collected.get(item.row.messageId);
      if (known) {
        if (known.text !== text) contentChanged = true;
        continue;
      }
      collected.set(item.row.messageId, { ...item, text });
      added += 1;
    }
    return added;
  };

  const reachedRangeStart = () =>
    options.stopBeforeEpochMs !== null &&
    [...collected.values()].some(
      ({ row }) => row.time.status === 'OK' && row.time.epochMs < (options.stopBeforeEpochMs ?? 0),
    );

  const finish = async (
    status: CollectOutcome['status'],
    stopReason: CollectStopReason,
    endBoundary: Evidence,
  ): Promise<CollectOutcome> => {
    let restored = false;
    if (view.isSameContext()) {
      view.restore(savedPosition);
      await view.settle();
      restored = Math.abs(view.position() - savedPosition) < 2;
    }
    const messages = [...collected.values()]
      .sort((a, b) => b.idNumber - a.idNumber)
      .map(({ row }) => row);
    return {
      status,
      stopReason,
      messages,
      evidence: {
        startBoundary:
          stopReason === 'REACHED_FIRST_GUIDE' || stopReason === 'REACHED_RANGE_START'
            ? 'CONFIRMED'
            : stopReason === 'CANCELLED' || stopReason === 'CONTEXT_CHANGED'
              ? 'UNKNOWN'
              : 'MISSING',
        endBoundary,
        continuity: collected.size === 0 ? 'UNKNOWN' : continuity,
      },
      contentChanged,
      stats: { steps, durationMs: now() - startedAt, restored, newAfterStart },
    };
  };

  // 1. 맨 아래에서 기준점 잡기
  view.scrollToBottom();
  await view.settle();
  const bottom = view.readWindow();
  const endBoundary: Evidence =
    bottom.generating || Math.abs(view.position()) >= 2 ? 'UNKNOWN' : 'CONFIRMED';
  const bottomIds = bottom.rows.flatMap((row) => parseMessageKey(row.messageId)?.idNumber ?? []);
  anchorIdNumber = bottomIds.length > 0 ? Math.min(...bottomIds) : null;
  absorb(bottom);

  let screen = bottom;
  /** 더 올라가지도, 새 메시지가 생기지도 않은 연속 횟수 (= 맨 위에서 기다린 횟수) */
  let idleAtTop = 0;
  // 2~4. 위로 올라가며 모으기
  for (;;) {
    if (options.signal?.aborted) return finish('CANCELLED', 'CANCELLED', endBoundary);
    if (!view.isSameContext()) {
      return finish('ABORTED_CONTEXT_CHANGED', 'CONTEXT_CHANGED', endBoundary);
    }
    if (reachedRangeStart()) return finish('DONE', 'REACHED_RANGE_START', endBoundary);
    if (screen.firstGuideVisible && idleAtTop >= limits.topConfirmations) {
      return finish('DONE', 'REACHED_FIRST_GUIDE', endBoundary);
    }
    if (!screen.firstGuideVisible && idleAtTop > limits.stuckRetries) {
      return finish('DONE', 'STUCK', endBoundary);
    }
    if (steps >= limits.maxSteps) return finish('DONE', 'LIMIT_STEPS', endBoundary);
    if (now() - startedAt >= limits.maxDurationMs) return finish('DONE', 'LIMIT_TIME', endBoundary);
    if (collected.size >= limits.maxMessages) return finish('DONE', 'LIMIT_MESSAGES', endBoundary);

    const moved = view.scrollUp();
    steps += 1;
    // 더 올라가지 않으면 맨 위다. 이전 대화를 불러올 시간을 더 준다
    await view.settle(moved ? undefined : limits.topWaitMs);
    screen = view.readWindow();
    const added = absorb(screen);
    options.onProgress?.({ steps, collected: collected.size });
    idleAtTop = moved || added > 0 ? 0 : idleAtTop + 1;
  }
}

const EVIDENCE_RANK: Record<Evidence, number> = { CONFIRMED: 0, UNKNOWN: 1, MISSING: 2 };

function worse(a: Evidence, b: Evidence): Evidence {
  return EVIDENCE_RANK[b] > EVIDENCE_RANK[a] ? b : a;
}
