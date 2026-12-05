import { MessageBlockSchema } from '@previously-on/shared';
import { z } from 'zod';

/**
 * Side Panel ↔ 제타 Content Script 메시지 계약 (Extension 전용, shared에 두지 않는다).
 * 받는 쪽은 항상 Schema로 parse한다. 다른 확장·페이지가 보낸 값이나 형식이 바뀐 값을 무시하기 위함이다.
 *
 * 통신 경로 (Service Worker를 거치지 않는다, DECISIONS D-25)
 * - Side Panel → 프레임: browser.tabs.sendMessage(tabId, msg, { frameId })
 * - 채팅 프레임 찾기: Side Panel이 탭의 모든 프레임에 CHAT_FRAME_HELLO를 보내면,
 *   채팅 프레임만 runtime.sendMessage(CHAT_FRAME_HERE)로 답한다. sender.frameId로 프레임을 안다.
 * - 오래 걸리는 작업: browser.tabs.connect(tabId, { frameId, name })의 Port
 */

/** Side Panel → Content Script (tabs.sendMessage) */
export const PanelRequestSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('CHAT_FRAME_HELLO'), nonce: z.string().min(1) }),
  z.object({ type: z.literal('GET_PAGE_INFO') }),
  z.object({ type: z.literal('GET_FRAME_ROOM_INFO') }),
  /** 개발 빌드 전용(03-3 파서 확인): 지금 그려진 메시지 행을 파싱해 돌려준다. 배포 빌드는 답하지 않는다 */
  z.object({ type: z.literal('DEBUG_PARSE_VISIBLE_MESSAGES') }),
]);
export type PanelRequest = z.infer<typeof PanelRequestSchema>;

/** 제타 페이지(top)가 GET_PAGE_INFO에 답하는 값 */
export const PageInfoSchema = z.object({
  path: z.string(),
  /** 페이지 안 채팅 iframe들의 run 값 (보통 1개) */
  chatFrameRunIds: z.array(z.string()),
});
export type PageInfo = z.infer<typeof PageInfoSchema>;

/**
 * 채팅 프레임이 GET_FRAME_ROOM_INFO에 답하는 값. 채팅방 인식에 필요한 것만 담고 대화 본문은 넣지 않는다.
 * 메시지 시각은 지금 그려진 행의 ID에서만 읽는다(인식 단계에서는 스크롤하지 않는다).
 */
export const FrameRoomInfoSchema = z.object({
  runId: z.string().nullable(),
  /** 헤더의 플롯 제목. 찾지 못하면 null */
  plotTitle: z.string().nullable(),
  visibleMessageCount: z.number().int().nonnegative(),
  /** 그려진 메시지가 있고, 모든 행의 ID에서 시각을 복원했는지 */
  visibleTimesParsed: z.boolean(),
  /** 맨 처음 안내 행이 보이는지 (= 가장 오래된 메시지까지 그려져 있음) */
  firstGuideVisible: z.boolean(),
  oldestVisibleEpochMs: z.number().nullable(),
});
export type FrameRoomInfo = z.infer<typeof FrameRoomInfoSchema>;

/** Content Script → Extension 페이지 (runtime.sendMessage) */
export const ContentEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('CHAT_FRAME_HERE'),
    nonce: z.string().min(1),
    runId: z.string().nullable(),
    /** 0×0 프레임이 아닌지 */
    visible: z.boolean(),
    /** 지금 그려진 메시지 행 개수 (연결 확인용) */
    rowCount: z.number().int().nonnegative(),
  }),
  z.object({ type: z.literal('PAGE_LOCATION_CHANGED'), path: z.string() }),
  /** 채팅 프레임의 인식 정보가 바뀜(맨 처음 안내가 나타남, 플롯 제목 변경) → 다시 읽어 갈 것 */
  z.object({ type: z.literal('FRAME_ROOM_INFO_CHANGED') }),
]);
export type ContentEvent = z.infer<typeof ContentEventSchema>;

/** 연결 확인(Spike)용 Port: 일정 간격 PING → PONG. 21초 이상 유지되는지 본다 */
export const SPIKE_PORT_NAME = 'spike-ping';
export const SpikePingSchema = z.object({ type: z.literal('PING'), seq: z.number().int() });
export const SpikePongSchema = z.object({
  type: z.literal('PONG'),
  seq: z.number().int(),
  at: z.number(),
});

/** 파싱한 메시지 행 (collect/parse-message.ts `ParsedMessageRow`와 같은 모양) */
export const ParsedMessageRowSchema = z.object({
  messageId: z.string(),
  observedIndex: z.number().int(),
  time: z.discriminatedUnion('status', [
    z.object({
      status: z.literal('OK'),
      epochMs: z.number(),
      source: z.literal('MESSAGE_ID_RULE'),
    }),
    z.object({
      status: z.literal('UNAVAILABLE'),
      reason: z.enum(['ID_PARSE_FAILED', 'OUT_OF_RANGE']),
    }),
  ]),
  blocks: z.array(MessageBlockSchema),
  hasUnparsedContent: z.boolean(),
  imageOnly: z.boolean().optional(),
});

/** 개발 빌드 전용 DEBUG_PARSE_VISIBLE_MESSAGES 응답. 메모리에서 화면 확인에만 쓰고 저장·전송하지 않는다 */
export const DebugVisibleMessagesSchema = z.object({
  /** 메시지 행 선택자에 걸렸지만 메시지로 해석하지 못한 행 수 */
  skippedRows: z.number().int().nonnegative(),
  rows: z.array(ParsedMessageRowSchema),
});
export type DebugVisibleMessages = z.infer<typeof DebugVisibleMessagesSchema>;

/**
 * 자동 스크롤 수집 Port (`browser.tabs.connect(tabId, { frameId, name: COLLECT_PORT_NAME })`).
 * Side Panel이 닫히거나 Port를 끊으면 프레임은 수집을 멈추고 스크롤을 되돌린다.
 * 수집 결과는 Side Panel 메모리에만 둔다(저장하지 않는다).
 */
export const COLLECT_PORT_NAME = 'collect';

export const CollectRequestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('START'),
    sessionId: z.string().min(1),
    /** 직접 날짜 선택의 시작 시각(KST 00:00). 전체면 null */
    stopBeforeEpochMs: z.number().nullable(),
  }),
  z.object({ type: z.literal('CANCEL'), sessionId: z.string().min(1) }),
]);
export type CollectRequest = z.infer<typeof CollectRequestSchema>;

const EvidenceSchema = z.enum(['CONFIRMED', 'MISSING', 'UNKNOWN']);

export const CollectOutcomeSchema = z.object({
  status: z.enum(['DONE', 'CANCELLED', 'ABORTED_CONTEXT_CHANGED']),
  stopReason: z.enum([
    'REACHED_FIRST_GUIDE',
    'REACHED_RANGE_START',
    'STUCK',
    'LIMIT_STEPS',
    'LIMIT_TIME',
    'LIMIT_MESSAGES',
    'CANCELLED',
    'CONTEXT_CHANGED',
  ]),
  messages: z.array(ParsedMessageRowSchema),
  evidence: z.object({
    startBoundary: EvidenceSchema,
    endBoundary: EvidenceSchema,
    continuity: EvidenceSchema,
  }),
  contentChanged: z.boolean(),
  stats: z.object({
    steps: z.number().int().nonnegative(),
    durationMs: z.number().nonnegative(),
    restored: z.boolean(),
    newAfterStart: z.number().int().nonnegative(),
  }),
});

export const CollectEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('PROGRESS'),
    sessionId: z.string(),
    steps: z.number().int().nonnegative(),
    collected: z.number().int().nonnegative(),
  }),
  z.object({ type: z.literal('RESULT'), sessionId: z.string(), outcome: CollectOutcomeSchema }),
  /** 스크롤 영역을 찾지 못함(채팅창이 아직 없음 등) */
  z.object({ type: z.literal('FAILED'), sessionId: z.string(), reason: z.literal('NO_SCROLLER') }),
]);
export type CollectEvent = z.infer<typeof CollectEventSchema>;
