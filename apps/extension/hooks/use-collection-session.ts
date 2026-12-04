import type { RequestedRange } from '@previously-on/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type CollectionSession,
  type CollectionSessionResult,
  connectionKey,
  startCollectionSession,
} from '@/features/zeta/collect/collection-session';
import type { RoomConnection } from '@/features/zeta/room-detection';

export type CollectionSessionState =
  | { status: 'IDLE' }
  | {
      status: 'RUNNING';
      range: RequestedRange;
      progress: { steps: number; collected: number } | null;
    }
  | { status: 'FINISHED'; range: RequestedRange; result: CollectionSessionResult };

/**
 * 현재 채팅방 연결(`useActiveRoom`)로 수집 세션을 하나 돌린다.
 * - 탭·채팅방·채팅 프레임 문서가 바뀌면 진행 중인 세션을 무효화한다(CONTEXT_CHANGED).
 *   같은 채팅방을 조용히 다시 인식한 것은 바뀐 것으로 보지 않는다.
 * - 새로 시작하거나 화면을 떠나면(패널 닫기 포함) 이전 세션을 취소한다.
 * - 끝난 세션이나 무효화된 세션의 늦은 진행·결과는 화면에 반영하지 않는다.
 */
export function useCollectionSession(connection: RoomConnection | null) {
  const [state, setState] = useState<CollectionSessionState>({ status: 'IDLE' });
  const session = useRef<CollectionSession | null>(null);
  const key = connectionKey(connection);

  const start = useCallback(
    (range: RequestedRange) => {
      if (!connection) return;
      session.current?.cancel();
      let current: CollectionSession | null = null;
      current = startCollectionSession(connection, range, {
        onProgress: (progress) => {
          if (session.current === current) setState({ status: 'RUNNING', range, progress });
        },
      });
      session.current = current;
      setState({ status: 'RUNNING', range, progress: null });
      void current.result.then((result) => {
        if (session.current !== current) return;
        session.current = null;
        setState({ status: 'FINISHED', range, result });
      });
    },
    [connection],
  );

  const cancel = useCallback(() => session.current?.cancel(), []);

  // 세션이 묶인 탭·채팅방·프레임과 지금 연결이 다르면 무효화한다
  useEffect(() => {
    if (session.current && session.current.key !== key) session.current.invalidate();
  }, [key]);

  useEffect(() => () => session.current?.cancel(), []);

  return { state, start, cancel };
}
