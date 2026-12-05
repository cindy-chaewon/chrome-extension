import type {
  GenerateRecapRequest,
  GenerateRecapResponse,
  RecapErrorCode,
} from '@previously-on/shared';
import { describe, expect, it, vi } from 'vitest';
import type {
  CollectionSession,
  CollectionSessionResult,
} from '@/features/zeta/collect/collection-session';
import type { RoomConnection } from '@/features/zeta/room-detection';
import { GenerateRecapError } from '@/lib/api-client';
import { generatedRecapMinimal } from '@/mocks/recaps';
import { type GenerationJobDeps, startGenerationJob } from './recap-generation-job';

const connection: RoomConnection = {
  tabId: 1,
  roomId: generatedRecapMinimal.roomId,
  frame: { frameId: 40, documentId: 'doc-1', runId: 'run-1', visible: true, rowCount: 15 },
};
const range = generatedRecapMinimal.requestedRange;
const request: GenerateRecapRequest = {
  messages: [
    {
      blocks: [
        { role: 'USER', speaker: null, paragraphs: [{ kind: 'DIALOGUE', text: '가상 대화' }] },
      ],
    },
  ],
} as GenerateRecapRequest;
const READY = {
  status: 'READY',
  request,
  coveredPeriod: generatedRecapMinimal.coveredPeriod,
} as unknown as CollectionSessionResult;
const RESPONSE: GenerateRecapResponse = {
  content: generatedRecapMinimal.content,
  createdAt: generatedRecapMinimal.createdAt,
};

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup() {
  const collected = deferred<CollectionSessionResult>();
  const generated = deferred<GenerateRecapResponse>();
  const session: CollectionSession = {
    key: 'key-1',
    result: collected.promise,
    cancel: vi.fn(() => collected.resolve({ status: 'CANCELLED' })),
    invalidate: vi.fn(() =>
      collected.resolve({
        status: 'BLOCKED',
        error: 'CONTEXT_CHANGED',
        judgement: null,
        outcome: null,
      }),
    ),
  };
  let signal: AbortSignal | null = null;
  const deps: GenerationJobDeps = {
    startCollection: vi.fn(() => session),
    generate: vi.fn((_request, s) => {
      signal = s;
      return generated.promise;
    }),
    newId: () => generatedRecapMinimal.id,
  };
  const job = startGenerationJob({ connection, plotTitle: null, range }, deps);
  return { job, deps, session, collected, generated, signal: () => signal };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('startGenerationJob', () => {
  it('수집 → 생성 → GeneratedRecap', async () => {
    const t = setup();
    expect(t.job.phase()).toBe('COLLECTING');
    expect(t.job.key).toBe('key-1');
    t.collected.resolve(READY);
    await flush();
    expect(t.job.phase()).toBe('GENERATING');
    expect(t.deps.generate).toHaveBeenCalledWith(request, expect.any(AbortSignal));
    t.generated.resolve(RESPONSE);

    expect(await t.job.result).toEqual({ status: 'SUCCESS', recap: generatedRecapMinimal });
    expect(t.job.phase()).toBe('DONE');
  });

  it.each<RecapErrorCode>(['NO_MESSAGES_IN_RANGE', 'COLLECTION_INCOMPLETE', 'INPUT_TOO_LARGE'])(
    '수집 단계에서 막히면(%s) 서버를 부르지 않고 실패한다',
    async (code) => {
      const t = setup();
      t.collected.resolve({ status: 'BLOCKED', error: code, judgement: null, outcome: null });
      expect(await t.job.result).toEqual({
        status: 'FAILED',
        error: { code, source: 'COLLECTION' },
      });
      expect(t.deps.generate).not.toHaveBeenCalled();
    },
  );

  it('수집 중 채팅방이 바뀌면 CONTEXT_CHANGED', async () => {
    const t = setup();
    t.job.invalidate();
    expect(t.session.invalidate).toHaveBeenCalled();
    expect(await t.job.result).toEqual({ status: 'CONTEXT_CHANGED' });
    expect(t.deps.generate).not.toHaveBeenCalled();
  });

  it('수집이 스스로 CONTEXT_CHANGED로 끝나도 같다', async () => {
    const t = setup();
    t.collected.resolve({
      status: 'BLOCKED',
      error: 'CONTEXT_CHANGED',
      judgement: null,
      outcome: null,
    });
    expect(await t.job.result).toEqual({ status: 'CONTEXT_CHANGED' });
  });

  it('서버 오류는 그 코드로 실패한다', async () => {
    const t = setup();
    t.collected.resolve(READY);
    await flush();
    t.generated.reject(new GenerateRecapError({ code: 'PROVIDER_TIMEOUT', source: 'SERVER' }));
    expect(await t.job.result).toEqual({
      status: 'FAILED',
      error: { code: 'PROVIDER_TIMEOUT', source: 'SERVER' },
    });
  });

  it('알 수 없는 오류는 INTERNAL_ERROR', async () => {
    const t = setup();
    t.collected.resolve(READY);
    await flush();
    t.generated.reject(new Error('boom'));
    expect(await t.job.result).toEqual({
      status: 'FAILED',
      error: { code: 'INTERNAL_ERROR', source: 'CLIENT' },
    });
  });

  it('수집 중 취소하면 수집을 멈추고 서버를 부르지 않는다', async () => {
    const t = setup();
    t.job.cancel();
    expect(t.session.cancel).toHaveBeenCalled();
    expect(await t.job.result).toEqual({ status: 'CANCELLED' });
    await flush();
    expect(t.deps.generate).not.toHaveBeenCalled();
  });

  it('생성 중 취소하면 요청을 중단하고, 늦게 온 응답은 버린다', async () => {
    const t = setup();
    t.collected.resolve(READY);
    await flush();
    t.job.cancel();
    expect(t.signal()?.aborted).toBe(true);
    expect(t.session.cancel).not.toHaveBeenCalled();
    t.generated.resolve(RESPONSE);
    expect(await t.job.result).toEqual({ status: 'CANCELLED' });
  });

  it('생성 중 다른 채팅방이 인식되면(invalidate) 요청을 중단한다', async () => {
    const t = setup();
    t.collected.resolve(READY);
    await flush();
    t.job.invalidate();
    expect(t.signal()?.aborted).toBe(true);
    expect(t.session.invalidate).not.toHaveBeenCalled();
    expect(await t.job.result).toEqual({ status: 'CONTEXT_CHANGED' });
  });

  it('끝난 작업의 취소는 결과를 바꾸지 않는다', async () => {
    const t = setup();
    t.collected.resolve(READY);
    await flush();
    t.generated.resolve(RESPONSE);
    await t.job.result;
    t.job.cancel();
    expect((await t.job.result).status).toBe('SUCCESS');
  });
});
