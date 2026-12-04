import type { RequestedRange } from '@previously-on/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameCollectResult } from '../frame-client';
import type { RoomConnection } from '../room-detection';
import { connectionKey, startCollectionSession } from './collection-session';

/** 채팅 프레임 통신을 대신하는 가짜. 결과를 테스트가 정해서 보낸다 */
const frame = vi.hoisted(() => ({
  resolve: (_: unknown): void => undefined,
  cancel: vi.fn(),
  lastOptions: null as unknown,
}));
vi.mock('../frame-client', () => ({
  startFrameCollection: (_tabId: number, _frameId: number, options: unknown) => {
    frame.lastOptions = options;
    return {
      result: new Promise((resolve) => {
        frame.resolve = resolve;
      }),
      cancel: frame.cancel,
    };
  },
}));

const connection: RoomConnection = {
  tabId: 1,
  roomId: 'room-a',
  frame: { frameId: 40, documentId: 'doc-1', runId: 'run-1', visible: true, rowCount: 15 },
};
const ALL: RequestedRange = { type: 'ALL' };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const completeOutcome = {
  status: 'DONE',
  stopReason: 'REACHED_FIRST_GUIDE',
  messages: [
    {
      messageId: 'message-MESSAGE-8203688283544-a',
      observedIndex: 1,
      time: { status: 'OK', epochMs: Date.UTC(2026, 11, 3, 15, 28), source: 'MESSAGE_ID_RULE' },
      blocks: [
        { role: 'NARRATION', speaker: null, paragraphs: [{ kind: 'ACTION', text: '도입.' }] },
      ],
      hasUnparsedContent: false,
    },
  ],
  evidence: { startBoundary: 'CONFIRMED', endBoundary: 'CONFIRMED', continuity: 'CONFIRMED' },
  contentChanged: false,
  stats: { steps: 2, durationMs: 1000, restored: true, newAfterStart: 0 },
} satisfies Extract<FrameCollectResult, { status: 'RESULT' }>['outcome'];

beforeEach(() => {
  frame.cancel.mockClear();
});

describe('connectionKey', () => {
  it('같은 탭·채팅방·프레임 문서면 연결 객체가 새로 만들어져도 같다', () => {
    expect(connectionKey({ ...connection, frame: { ...connection.frame, rowCount: 27 } })).toBe(
      connectionKey(connection),
    );
  });

  it('탭·채팅방·프레임 문서·run이 바뀌면 다르다, 연결이 없으면 null', () => {
    const key = connectionKey(connection);
    expect(connectionKey({ ...connection, tabId: 2 })).not.toBe(key);
    expect(connectionKey({ ...connection, roomId: 'room-b' })).not.toBe(key);
    expect(
      connectionKey({ ...connection, frame: { ...connection.frame, documentId: 'doc-2' } }),
    ).not.toBe(key);
    expect(
      connectionKey({ ...connection, frame: { ...connection.frame, runId: 'run-2' } }),
    ).not.toBe(key);
    expect(connectionKey(null)).toBeNull();
  });
});

describe('startCollectionSession', () => {
  it('수집 결과가 COMPLETE면 READY와 서버 요청', async () => {
    const session = startCollectionSession(connection, ALL);
    expect(frame.lastOptions).toMatchObject({ stopBeforeEpochMs: null });
    frame.resolve({ status: 'RESULT', outcome: completeOutcome });
    const result = await session.result;
    expect(result.status).toBe('READY');
    expect(result.status === 'READY' && result.request.messages).toHaveLength(1);
  });

  it('직접 날짜는 시작일 KST 00:00에서 멈추도록 프레임에 알린다', () => {
    startCollectionSession(connection, {
      type: 'CUSTOM',
      startDate: '2026-12-05',
      endDate: '2026-12-05',
    });
    expect(frame.lastOptions).toMatchObject({
      stopBeforeEpochMs: Date.parse('2026-12-04T15:00:00Z'),
    });
  });

  it('무효화하면 프레임 수집을 멈추고 CONTEXT_CHANGED, 늦게 온 결과는 버린다', async () => {
    const session = startCollectionSession(connection, ALL);
    session.invalidate();
    frame.resolve({ status: 'RESULT', outcome: completeOutcome });
    await flush();
    expect(frame.cancel).toHaveBeenCalledOnce();
    expect(await session.result).toEqual({
      status: 'BLOCKED',
      error: 'CONTEXT_CHANGED',
      judgement: null,
      outcome: null,
    });
  });

  it('취소하면 CANCELLED', async () => {
    const session = startCollectionSession(connection, ALL);
    session.cancel();
    expect(await session.result).toEqual({ status: 'CANCELLED' });
    expect(frame.cancel).toHaveBeenCalledOnce();
  });

  it('결과 전에 프레임이 사라지면 CONTEXT_CHANGED, 스크롤 영역이 없으면 COLLECTION_INCOMPLETE', async () => {
    const gone = startCollectionSession(connection, ALL);
    frame.resolve({ status: 'FAILED', reason: 'DISCONNECTED' });
    expect(await gone.result).toMatchObject({ status: 'BLOCKED', error: 'CONTEXT_CHANGED' });

    const noScroller = startCollectionSession(connection, ALL);
    frame.resolve({ status: 'FAILED', reason: 'NO_SCROLLER' });
    expect(await noScroller.result).toMatchObject({
      status: 'BLOCKED',
      error: 'COLLECTION_INCOMPLETE',
    });
  });

  it('판정이 COMPLETE가 아니면 판정의 오류 코드로 막는다', async () => {
    const session = startCollectionSession(connection, ALL);
    frame.resolve({
      status: 'RESULT',
      outcome: {
        ...completeOutcome,
        stopReason: 'STUCK',
        evidence: { ...completeOutcome.evidence, startBoundary: 'MISSING' },
      },
    });
    expect(await session.result).toMatchObject({
      status: 'BLOCKED',
      error: 'COLLECTION_INCOMPLETE',
    });
  });
});
