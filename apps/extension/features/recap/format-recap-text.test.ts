import { describe, expect, it } from 'vitest';
import { generatedRecap, generatedRecapMinimal, savedRecapDetail } from '@/mocks/recaps';
import { formatRecapText } from './format-recap-text';
import { formatRecapRange } from './recap-format';

describe('formatRecapText', () => {
  it('화면 순서대로 모든 섹션을 평문으로 묶는다', () => {
    const { content } = generatedRecap;
    const text = formatRecapText(generatedRecap, { kind: 'created', at: generatedRecap.createdAt });
    const range = formatRecapRange(generatedRecap.requestedRange, generatedRecap.coveredPeriod);

    expect(text.startsWith(`${content.episodeTitle}\n${range} · 12월 4일 생성\n\n`)).toBe(true);
    const order = [
      '[한눈에 보는 지난 이야기]',
      content.overview,
      '[우리의 지난 이야기]',
      ...content.narrative,
      ...content.highlights.flatMap((highlight) => [
        `[${highlight.title}]`,
        ...highlight.items.map((item) => `- ${item.title}: ${item.description}`),
      ]),
      '[아직 끝나지 않은 이야기]',
      ...content.unfinishedStories.map((item) => `- ${item.title}: ${item.description}`),
    ];
    let cursor = 0;
    for (const part of order) {
      const index = text.indexOf(part, cursor);
      expect(index, part).toBeGreaterThanOrEqual(cursor);
      cursor = index + part.length;
    }
  });

  it('빈 섹션과 내부 유형 이름은 넣지 않는다', () => {
    const text = formatRecapText(generatedRecapMinimal, {
      kind: 'created',
      at: generatedRecapMinimal.createdAt,
    });
    expect(text).not.toContain('[아직 끝나지 않은 이야기]');
    expect(text.match(/\[/g)).toHaveLength(2);

    const full = formatRecapText(generatedRecap, { kind: 'created', at: generatedRecap.createdAt });
    for (const type of ['RELATIONSHIPS', 'CONFLICTS', 'CLUES', 'WORLD', 'JOURNEY', 'MOMENTS']) {
      expect(full).not.toContain(type);
    }
  });

  it('저장한 이야기는 저장 날짜를 쓴다', () => {
    const text = formatRecapText(savedRecapDetail, { kind: 'saved', at: savedRecapDetail.savedAt });
    expect(text.split('\n')[1]).toMatch(/저장$/);
  });
});
