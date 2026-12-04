import type { SavedRecap } from '@previously-on/shared';
import { ChevronRight } from 'lucide-react';
import { formatMonthDay, formatRecapRange } from '@/features/recap/recap-format';

interface SavedRecapCardProps {
  recap: SavedRecap;
  onOpen: () => void;
}

/**
 * S-03 저장한 이야기 카드 (Figma StoryCard). 카드 전체가 S-07로 가는 버튼이다.
 * 범위 → 에피소드 제목 → 소개(한눈에 보기, 2줄 말줄임) → 저장일. 에피소드 번호는 붙이지 않는다.
 */
export function SavedRecapCard({ recap, onOpen }: SavedRecapCardProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full flex-col gap-1 rounded-lg border border-border bg-card p-4 text-left outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="text-caption-strong text-accent-foreground">
        {formatRecapRange(recap.requestedRange, recap.coveredPeriod)}
      </span>
      <span className="text-title-sm break-words text-foreground">
        {recap.content.episodeTitle}
      </span>
      <span className="line-clamp-2 text-body-sm text-muted-foreground">
        {recap.content.overview}
      </span>
      <span className="flex items-center gap-1">
        <span className="flex-1 text-caption text-tertiary">
          {formatMonthDay(recap.savedAt)} 저장
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-tertiary" />
      </span>
    </button>
  );
}
