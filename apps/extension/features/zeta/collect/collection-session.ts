import type {
  CoveredPeriod,
  GenerateRecapRequest,
  RecapErrorCode,
  RequestedRange,
} from '@previously-on/shared';
import { type FrameCollectOutcome, startFrameCollection } from '../frame-client';
import type { RoomConnection } from '../room-detection';
import { customRangeBounds } from './range-filter';
import { toRecapInput } from './to-recap-input';
import { type CollectionJudgement, judgeCollection } from './verdict';

/**
 * 수집 세션: 현재 채팅방의 채팅 프레임에서 자동 스크롤 수집 → 범위 필터·완료 판정 → 서버 입력 변환.
 * 세션은 시작할 때의 탭·채팅방·채팅 프레임 문서에 묶인다. 그중 하나라도 바뀌면 세션을 무효화하고
 * (`CONTEXT_CHANGED`), 그 뒤에 도착한 결과는 버린다. 결과는 메모리에만 두고 저장하지 않는다.
 */

export type CollectionSessionResult =
  /** 생성 가능: COMPLETE이고 범위 안 메시지가 있음 */
  | {
      status: 'READY';
      judgement: CollectionJudgement;
      request: GenerateRecapRequest;
      coveredPeriod: CoveredPeriod;
      /** 수집기 원본 결과 (진단용: 멈춘 이유·통계) */
      outcome: FrameCollectOutcome;
    }
  /** 생성 불가: 판정 결과의 오류, 또는 수집 자체의 실패 */
  | {
      status: 'BLOCKED';
      error: RecapErrorCode;
      judgement: CollectionJudgement | null;
      outcome: FrameCollectOutcome | null;
    }
  /** 사용자가 취소함. 프레임은 스크롤을 되돌린다 */
  | { status: 'CANCELLED' };

export interface CollectionSession {
  /** 세션이 묶인 탭·채팅방·채팅 프레임 문서 */
  key: string;
  result: Promise<CollectionSessionResult>;
  cancel(): void;
  /** 탭·채팅방·프레임이 바뀌었을 때. 수집을 멈추고 결과를 CONTEXT_CHANGED로 끝낸다 */
  invalidate(): void;
}

/**
 * 세션을 묶는 기준. 같은 채팅방을 조용히 다시 인식해(연결 객체가 새로 만들어져도) 값이 같으면 같은 세션이다.
 * 채팅 프레임 문서가 바뀌면(새로고침·채팅방 이동으로 iframe이 다시 로드) documentId가 달라진다.
 */
export function connectionKey(connection: RoomConnection | null): string | null {
  if (!connection) return null;
  const { tabId, roomId, frame } = connection;
  return [
    tabId,
    roomId,
    frame.frameId,
    frame.documentId ?? 'no-document',
    frame.runId ?? 'no-run',
  ].join('|');
}

export function startCollectionSession(
  connection: RoomConnection,
  range: RequestedRange,
  options: { onProgress?: (progress: { steps: number; collected: number }) => void } = {},
): CollectionSession {
  const key = connectionKey(connection) ?? '';
  const frameCollection = startFrameCollection(connection.tabId, connection.frame.frameId, {
    // 직접 날짜는 시작일 이전 메시지를 확인하면 더 올라가지 않는다
    stopBeforeEpochMs: customRangeBounds(range)?.startMs ?? null,
    onProgress: options.onProgress,
  });

  let settle: (result: CollectionSessionResult) => void = () => undefined;
  let settled = false;
  const result = new Promise<CollectionSessionResult>((resolve) => {
    settle = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
  });

  void frameCollection.result.then((frameResult) => {
    if (frameResult.status === 'CANCELLED') return settle({ status: 'CANCELLED' });
    if (frameResult.status === 'FAILED') {
      // 결과 전에 프레임이 사라졌으면 채팅방·페이지가 바뀐 것이다. 스크롤 영역이 없으면 수집 실패
      return settle({
        status: 'BLOCKED',
        error: frameResult.reason === 'DISCONNECTED' ? 'CONTEXT_CHANGED' : 'COLLECTION_INCOMPLETE',
        judgement: null,
        outcome: null,
      });
    }
    if (frameResult.outcome.status === 'CANCELLED') return settle({ status: 'CANCELLED' });

    const { outcome } = frameResult;
    const judgement = judgeCollection(outcome, range);
    const input = toRecapInput(judgement);
    if (input.status === 'READY') {
      return settle({
        status: 'READY',
        judgement,
        request: input.request,
        coveredPeriod: input.coveredPeriod,
        outcome,
      });
    }
    return settle({
      status: 'BLOCKED',
      // SCHEMA_MISMATCH는 판정 오류가 없을 때만 생긴다(파서 버그). 수집 불완전으로 막는다
      error: judgement.error ?? 'COLLECTION_INCOMPLETE',
      judgement,
      outcome,
    });
  });

  return {
    key,
    result,
    cancel() {
      if (settled) return;
      frameCollection.cancel();
      settle({ status: 'CANCELLED' });
    },
    invalidate() {
      if (settled) return;
      frameCollection.cancel();
      settle({ status: 'BLOCKED', error: 'CONTEXT_CHANGED', judgement: null, outcome: null });
    },
  };
}
