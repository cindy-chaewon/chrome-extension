import {
  type GeneratedRecap,
  GeneratedRecapSchema,
  type GenerateRecapRequest,
  type GenerateRecapResponse,
  RECAP_SCHEMA_VERSION,
  type RequestedRange,
} from '@previously-on/shared';
import {
  type CollectionSession,
  startCollectionSession,
} from '@/features/zeta/collect/collection-session';
import type { RoomConnection } from '@/features/zeta/room-detection';
import { GenerateRecapError, generateRecap } from '@/lib/api-client';
import type { RecapError } from './recap-error';

/**
 * 생성 작업 하나 (S-05): 대화 수집 → 서버(Gemini) 생성 → GeneratedRecap.
 * - 수집 중에는 Phase 03 규칙대로 탭·채팅방·프레임 중 하나라도 바뀌면 멈춘다(`invalidate`).
 * - 수집이 끝난 뒤에는 작업이 채팅방(roomId)에 묶인다. 다른 채팅방이 인식될 때만 멈춘다(DECISIONS D-29).
 *   어느 시점에 멈출지는 호출한 쪽(`phase`, `roomId`, `key`로 판단)이 정한다.
 * - 결과는 한 번만 정해진다. 취소·무효화 뒤에 도착한 응답은 버린다.
 * - 자동 재시도하지 않는다. 다시 시도는 새 작업이다.
 */

export type GenerationOutcome =
  | { status: 'SUCCESS'; recap: GeneratedRecap }
  | { status: 'FAILED'; error: RecapError }
  /** 채팅방이 바뀌어 멈춤 → 오류 화면 대신 작업 종료 + Toast */
  | { status: 'CONTEXT_CHANGED' }
  | { status: 'CANCELLED' };

export type GenerationPhase = 'COLLECTING' | 'GENERATING' | 'DONE';

export interface GenerationJob {
  /** 수집 세션이 묶인 탭·채팅방·프레임 (connectionKey) */
  readonly key: string;
  readonly roomId: string;
  readonly range: RequestedRange;
  phase(): GenerationPhase;
  result: Promise<GenerationOutcome>;
  /** 사용자 취소 */
  cancel(): void;
  /** 채팅방·탭·프레임이 바뀜 */
  invalidate(): void;
}

export interface GenerationJobInput {
  connection: RoomConnection;
  plotTitle: string | null;
  range: RequestedRange;
}

/** 테스트에서 수집·서버 호출을 바꾼다 */
export interface GenerationJobDeps {
  startCollection: (connection: RoomConnection, range: RequestedRange) => CollectionSession;
  generate: (request: GenerateRecapRequest, signal: AbortSignal) => Promise<GenerateRecapResponse>;
  newId: () => string;
}

const defaultDeps: GenerationJobDeps = {
  startCollection: (connection, range) => startCollectionSession(connection, range),
  generate: generateRecap,
  newId: () => crypto.randomUUID(),
};

export function startGenerationJob(
  input: GenerationJobInput,
  deps: GenerationJobDeps = defaultDeps,
): GenerationJob {
  const { connection, plotTitle, range } = input;
  const controller = new AbortController();
  let phase: GenerationPhase = 'COLLECTING';
  // 비동기 경계마다 다시 확인한다 (그 사이 취소·무효화될 수 있음)
  const isDone = () => phase === 'DONE';
  let settle: (outcome: GenerationOutcome) => void = () => undefined;
  const result = new Promise<GenerationOutcome>((resolve) => {
    settle = (outcome) => {
      if (phase === 'DONE') return;
      phase = 'DONE';
      resolve(outcome);
    };
  });

  const session = deps.startCollection(connection, range);

  void (async () => {
    const collected = await session.result;
    if (isDone()) return;
    if (collected.status === 'CANCELLED') return settle({ status: 'CANCELLED' });
    if (collected.status === 'BLOCKED') {
      return settle(
        collected.error === 'CONTEXT_CHANGED'
          ? { status: 'CONTEXT_CHANGED' }
          : { status: 'FAILED', error: { code: collected.error, source: 'COLLECTION' } },
      );
    }

    phase = 'GENERATING';
    let response: GenerateRecapResponse;
    try {
      response = await deps.generate(collected.request, controller.signal);
    } catch (error) {
      if (isDone() || controller.signal.aborted) return;
      return settle({
        status: 'FAILED',
        error:
          error instanceof GenerateRecapError
            ? error.recapError
            : { code: 'INTERNAL_ERROR', source: 'CLIENT' },
      });
    }
    if (isDone()) return;

    const recap = GeneratedRecapSchema.safeParse({
      id: deps.newId(),
      roomId: connection.roomId,
      plotTitle,
      requestedRange: range,
      coveredPeriod: collected.coveredPeriod,
      createdAt: response.createdAt,
      content: response.content,
      schemaVersion: RECAP_SCHEMA_VERSION,
    });
    settle(
      recap.success
        ? { status: 'SUCCESS', recap: recap.data }
        : { status: 'FAILED', error: { code: 'INTERNAL_ERROR', source: 'CLIENT' } },
    );
  })();

  const stop = (outcome: GenerationOutcome, stopCollection: () => void) => {
    if (isDone()) return;
    if (phase === 'COLLECTING') stopCollection();
    controller.abort();
    settle(outcome);
  };

  return {
    key: session.key,
    roomId: connection.roomId,
    range,
    phase: () => phase,
    result,
    cancel: () => stop({ status: 'CANCELLED' }, () => session.cancel()),
    invalidate: () => stop({ status: 'CONTEXT_CHANGED' }, () => session.invalidate()),
  };
}
