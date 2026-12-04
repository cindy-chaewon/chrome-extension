import type { RequestedRange } from '@previously-on/shared';
import { useEffect, useState } from 'react';
import { StoryWeaveLoader } from '@/components/common/story-weave-loader';
import { formatRequestedRange } from '@/features/recap/recap-format';
import { GENERATION_PROGRESS_MESSAGES } from '@/features/recap/recap-states';
import { AUTO_SCROLL_NOTICE } from './generation-messages';

/** 순환 문구 간격 (Figma S-05-A 노트: 약 3초) */
export const GENERATION_MESSAGE_INTERVAL_MS = 3000;

/**
 * S-05-A 생성 중 본문: 범위 배지 → 로딩 일러스트 → 순환 문구 → 자동 스크롤 안내.
 * 문구는 실제 단계와 무관하게 타이머로만 바뀌고, 진행률·예상 시간은 보이지 않는다.
 * 보조기술에는 바뀌는 문구 대신 고정 안내를 한 번만 읽어 준다(3초마다 읽히지 않게).
 */
export function GenerationProgressView({ range }: { range: RequestedRange }) {
  const message = useRotatingMessage(GENERATION_PROGRESS_MESSAGES, GENERATION_MESSAGE_INTERVAL_MS);

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-3.5 px-6 py-5 text-center">
      <p role="status" className="sr-only">
        지난 이야기를 만들고 있어요.
      </p>
      <span className="rounded-full bg-accent px-3 py-1.5 text-caption-strong text-accent-foreground">
        {formatRequestedRange(range)}
      </span>
      <StoryWeaveLoader width={200} />
      <p aria-hidden="true" className="w-full text-title-md text-foreground">
        {message}
      </p>
      <div className="flex w-full flex-col gap-0.5 rounded-lg border border-border bg-card px-3.5 py-3">
        <p className="text-body-md-strong whitespace-pre-line text-foreground">
          {AUTO_SCROLL_NOTICE.title}
        </p>
        <p className="text-caption text-muted-foreground">{AUTO_SCROLL_NOTICE.description}</p>
      </div>
    </section>
  );
}

function useRotatingMessage(messages: readonly string[], intervalMs: number): string {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % messages.length),
      intervalMs,
    );
    return () => window.clearInterval(timer);
  }, [messages.length, intervalMs]);
  return messages[index] ?? '';
}
