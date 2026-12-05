import {
  type CoveredPeriod,
  type GeneratedRecap,
  GeneratedRecapSchema,
  type GenerateRecapRequest,
  RECAP_SCHEMA_VERSION,
  type RequestedRange,
} from '@previously-on/shared';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { GENERATION_ERROR_COPY } from '@/features/generation/generation-messages';
import { RecapContentView } from '@/features/recap/recap-content';
import { GenerateRecapError, generateRecap } from '@/lib/api-client';

interface RecapGenerationCheckProps {
  /** 수집 세션이 묶인 탭·채팅방·프레임 (connectionKey). 바뀌면 진행 중인 생성을 중단하고 결과를 버린다 */
  sessionKey: string | null;
  roomId: string;
  plotTitle: string | null;
  range: RequestedRange;
  request: GenerateRecapRequest;
  coveredPeriod: CoveredPeriod;
}

type Outcome =
  | { status: 'SUCCESS'; recap: GeneratedRecap; ms: number }
  | { status: 'FAILED'; code: string; ms: number }
  | { status: 'CANCELLED' };

/**
 * 개발 빌드 전용 (Phase 04-5): 수집 결과(READY)를 실제 서버 → Gemini로 보내고, 결과를 S-06과 같은
 * `RecapContentView`로 렌더링한다. 실제 화면 흐름(S-02 → S-05 → S-06)은 `LiveApp`이 맡는다.
 * - 본인이 만든 가상 플롯 테스트 대화에만 쓴다(DECISIONS D-27). 결과는 이 화면 메모리에만 두고 저장하지 않는다.
 * - 자동 재시도 없음(QueryClient mutations retry 0). 버튼을 눌렀을 때만 요청한다.
 */
export function RecapGenerationCheck(props: RecapGenerationCheckProps) {
  const { sessionKey, roomId, plotTitle, range, request, coveredPeriod } = props;
  const controller = useRef<AbortController | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const mutation = useMutation({
    mutationFn: ({ signal }: { signal: AbortSignal }) => generateRecap(request, signal),
  });

  const run = () => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setOutcome(null);
    const startedAt = performance.now();
    mutation.mutate(
      { signal: current.signal },
      {
        onSuccess: (response) => {
          if (controller.current !== current) return; // 무효화·새 요청 이후의 늦은 응답은 버린다
          const recap = GeneratedRecapSchema.parse({
            id: crypto.randomUUID(),
            roomId,
            plotTitle,
            requestedRange: range,
            coveredPeriod,
            createdAt: response.createdAt,
            content: response.content,
            schemaVersion: RECAP_SCHEMA_VERSION,
          });
          setOutcome({ status: 'SUCCESS', recap, ms: performance.now() - startedAt });
        },
        onError: (error) => {
          if (controller.current !== current) return;
          setOutcome(
            current.signal.aborted
              ? { status: 'CANCELLED' }
              : {
                  status: 'FAILED',
                  code: error instanceof GenerateRecapError ? error.recapError.code : 'UNKNOWN',
                  ms: performance.now() - startedAt,
                },
          );
        },
      },
    );
  };

  const cancel = () => controller.current?.abort();

  // 채팅방·프레임이 바뀌거나(수집 결과가 바뀌면 이 컴포넌트도 새로 그려짐) 화면을 떠나면 중단하고 결과를 버린다
  // biome-ignore lint/correctness/useExhaustiveDependencies: sessionKey가 바뀔 때만 무효화한다
  useEffect(() => {
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [sessionKey]);

  const copyInput = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(request, null, 2));
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <section className="flex flex-col gap-2 rounded-md border border-border p-2">
      <h3 className="text-body-md-strong">Gemini 생성 (Phase 04, 개발용)</h3>
      <p className="text-muted-foreground">
        본인이 만든 가상 플롯의 테스트 대화에만 사용해요. 결과는 저장하지 않아요.
      </p>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={run} disabled={mutation.isPending}>
          Gemini로 생성
        </Button>
        <Button variant="secondary" onClick={cancel} disabled={!mutation.isPending}>
          취소
        </Button>
      </div>
      <p className="text-center text-caption text-tertiary">
        선택한 대화는 지난 이야기 생성을 위해 Google Gemini로 전달돼요.
      </p>
      <Button variant="secondary" onClick={copyInput}>
        평가용 입력 복사 (eval-local)
      </Button>
      {copyState !== 'idle' && (
        <p className="text-muted-foreground">
          {copyState === 'copied'
            ? '복사했어요. apps/server/eval-local/<이름>.json에 붙여 넣으세요(Git 제외 폴더).'
            : '클립보드에 복사하지 못했어요.'}
        </p>
      )}

      {mutation.isPending && <p role="status">생성 중… (서버 → Gemini)</p>}
      {outcome?.status === 'CANCELLED' && <p role="status">취소했어요. 결과는 버렸어요.</p>}
      {outcome?.status === 'FAILED' && (
        <div role="status" className="rounded-md border border-destructive p-2">
          <p className="text-destructive">
            {outcome.code} · {(outcome.ms / 1000).toFixed(1)}초
          </p>
          {outcome.code in GENERATION_ERROR_COPY && (
            <p>{GENERATION_ERROR_COPY[outcome.code as keyof typeof GENERATION_ERROR_COPY].title}</p>
          )}
        </div>
      )}
      {outcome?.status === 'SUCCESS' && (
        <>
          <p role="status" className="text-primary">
            성공 · {(outcome.ms / 1000).toFixed(1)}초 · 줄거리{' '}
            {outcome.recap.content.narrative.length}
            문단 · 맞춤형 {outcome.recap.content.highlights.map((h) => h.type).join(', ') || '없음'}{' '}
            · 미해결 {outcome.recap.content.unfinishedStories.length}
          </p>
          <div className="rounded-md border border-primary">
            <RecapContentView
              recap={outcome.recap}
              dateLabel={{ kind: 'created', at: outcome.recap.createdAt }}
            />
          </div>
        </>
      )}
    </section>
  );
}
