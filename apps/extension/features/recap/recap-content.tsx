import type { GeneratedRecap, Highlight, RecapItem } from '@previously-on/shared';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { HIGHLIGHT_ICONS, NARRATIVE_ICON, OVERVIEW_ICON, UNFINISHED_ICON } from './highlight-icons';
import { formatMonthDay, formatRecapRange } from './recap-format';
import { RECAP_SECTION_TITLES } from './recap-section-titles';

interface RecapContentViewProps {
  recap: GeneratedRecap;
  /** 헤더 메타의 날짜: 생성 결과(S-06)는 생성일, 저장한 이야기(S-07)는 저장일 (F-47) */
  dateLabel: { kind: 'created' | 'saved'; at: string };
}

/**
 * 지난 이야기 콘텐츠 (S-06·S-07 공통). 화면 순서: 에피소드 제목 → 한눈에 보기 → 줄거리 →
 * 맞춤형 콘텐츠(0~2) → 아직 끝나지 않은 이야기. 빈 배열 섹션은 렌더링하지 않는다(S-06-C).
 * 모든 문자열은 React 평문으로 렌더링한다(HTML 주입 없음).
 */
export function RecapContentView({ recap, dateLabel }: RecapContentViewProps) {
  const { content } = recap;
  const dateText = `${formatMonthDay(dateLabel.at)} ${dateLabel.kind === 'created' ? '생성' : '저장'}`;

  return (
    <article className="flex flex-col gap-8 px-5 py-6">
      <header className="flex flex-col gap-2">
        <p className="text-overline text-accent-foreground">PREVIOUSLY ON</p>
        <h2 className="text-display-lg text-foreground">{content.episodeTitle}</h2>
        <p className="text-caption text-tertiary">
          {formatRecapRange(recap.requestedRange, recap.coveredPeriod)} · {dateText}
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={OVERVIEW_ICON}>{RECAP_SECTION_TITLES.overview}</SectionTitle>
        <blockquote className="rounded-sm border-l-3 border-primary bg-card p-4 text-body-reading text-foreground">
          {content.overview}
        </blockquote>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle icon={NARRATIVE_ICON}>{RECAP_SECTION_TITLES.narrative}</SectionTitle>
        {content.narrative.map((paragraph, index) => (
          // 문단은 순서가 고정된 불변 데이터라 순서를 key로 쓴다.
          // biome-ignore lint/suspicious/noArrayIndexKey: 불변 스냅샷의 문단 순서
          <p key={index} className="text-body-reading text-body">
            {paragraph}
          </p>
        ))}
      </section>

      {content.highlights.map((highlight) => (
        <HighlightSection key={highlight.type} highlight={highlight} />
      ))}

      {content.unfinishedStories.length > 0 && (
        <SectionCard icon={UNFINISHED_ICON} title={RECAP_SECTION_TITLES.unfinished}>
          <ItemList
            items={content.unfinishedStories}
            marker={
              <span
                aria-hidden="true"
                className="mt-1 size-3.5 shrink-0 rounded-full border-[1.5px] border-accent-pink"
              />
            }
          />
        </SectionCard>
      )}
    </article>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-title-sm text-foreground">
      <Icon aria-hidden="true" className="size-4.5 shrink-0 text-accent-foreground" />
      {children}
    </h3>
  );
}

function SectionCard({
  icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <SectionTitle icon={icon}>{title}</SectionTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function HighlightSection({ highlight }: { highlight: Highlight }) {
  return (
    <SectionCard icon={HIGHLIGHT_ICONS[highlight.type]} title={highlight.title}>
      <ItemList
        items={highlight.items}
        marker={
          <span
            aria-hidden="true"
            className="w-0.75 shrink-0 self-stretch rounded-full bg-primary"
          />
        }
      />
    </SectionCard>
  );
}

function ItemList({ items, marker }: { items: RecapItem[]; marker: ReactNode }) {
  return (
    <ul className="flex flex-col gap-4">
      {items.map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 불변 스냅샷의 항목 순서
        <li key={index} className="flex items-start gap-3">
          {marker}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-body-md-strong text-foreground">{item.title}</p>
            <p className="text-body-sm text-muted-foreground">{item.description}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
