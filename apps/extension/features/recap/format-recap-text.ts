import type { GeneratedRecap, RecapItem } from '@previously-on/shared';
import { formatMonthDay, formatRecapRange } from './recap-format';
import { RECAP_SECTION_TITLES } from './recap-section-titles';

/**
 * 복사하기(F-42 · F-49)용 평문. 화면 표시 순서(제목 → 범위·날짜 → 한눈에 보기 → 줄거리 →
 * 맞춤형 콘텐츠 → 아직 끝나지 않은 이야기)를 따른다. 빈 섹션과 내부 유형 이름(enum)은 넣지 않는다.
 * 형식은 DECISIONS D-29.
 */
export function formatRecapText(
  recap: GeneratedRecap,
  dateLabel: { kind: 'created' | 'saved'; at: string },
): string {
  const { content } = recap;
  const dateText = `${formatMonthDay(dateLabel.at)} ${dateLabel.kind === 'created' ? '생성' : '저장'}`;
  const blocks: string[] = [
    [
      content.episodeTitle,
      `${formatRecapRange(recap.requestedRange, recap.coveredPeriod)} · ${dateText}`,
    ].join('\n'),
    section(RECAP_SECTION_TITLES.overview, content.overview),
    section(RECAP_SECTION_TITLES.narrative, content.narrative.join('\n\n')),
    ...content.highlights.map((highlight) => section(highlight.title, itemLines(highlight.items))),
  ];
  if (content.unfinishedStories.length > 0) {
    blocks.push(section(RECAP_SECTION_TITLES.unfinished, itemLines(content.unfinishedStories)));
  }
  return blocks.join('\n\n');
}

function section(title: string, body: string): string {
  return `[${title}]\n${body}`;
}

function itemLines(items: RecapItem[]): string {
  return items.map((item) => `- ${item.title}: ${item.description}`).join('\n');
}
