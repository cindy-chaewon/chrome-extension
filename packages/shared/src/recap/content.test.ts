import { describe, expect, it } from 'vitest';
import {
  HIGHLIGHT_TYPES,
  HighlightSchema,
  RECAP_TEXT_MAX_LENGTH,
  type RecapContent,
  RecapContentSchema,
} from './content.js';

const item = { title: '파티장 잠입', description: '목표 인물의 금고 위치를 확인했다.' };

const validContent: RecapContent = {
  episodeTitle: '거짓말로 시작된 동맹',
  overview: '서로를 경계하던 두 스파이는 예상치 못한 위기를 계기로 함께 움직이기 시작했다.',
  narrative: ['첫 번째 문단.', '두 번째 문단.'],
  highlights: [
    { type: 'RELATIONSHIPS', title: '우리 사이의 변화', items: [item] },
    { type: 'JOURNEY', title: '지금까지의 여정', items: [item, item] },
  ],
  unfinishedStories: [{ title: '금고 속 서류의 정체', description: '아직 열어 보지 못했다.' }],
};

const parse = (patch: Partial<Record<keyof RecapContent, unknown>>) =>
  RecapContentSchema.safeParse({ ...validContent, ...patch });

describe('HighlightSchema', () => {
  it.each(HIGHLIGHT_TYPES)('%s 유형을 통과한다', (type) => {
    expect(HighlightSchema.safeParse({ type, title: '제목', items: [item] }).success).toBe(true);
  });

  it('정의되지 않은 유형을 거부한다', () => {
    expect(
      HighlightSchema.safeParse({ type: 'ROMANCE', title: '제목', items: [item] }).success,
    ).toBe(false);
  });

  it('항목은 1~3개다', () => {
    expect(HighlightSchema.safeParse({ type: 'CLUES', title: '제목', items: [] }).success).toBe(
      false,
    );
    expect(
      HighlightSchema.safeParse({ type: 'CLUES', title: '제목', items: [item, item, item] })
        .success,
    ).toBe(true);
    expect(
      HighlightSchema.safeParse({ type: 'CLUES', title: '제목', items: [item, item, item, item] })
        .success,
    ).toBe(false);
  });

  it('빈 제목·항목 설명을 거부한다', () => {
    expect(HighlightSchema.safeParse({ type: 'CLUES', title: '  ', items: [item] }).success).toBe(
      false,
    );
    expect(
      HighlightSchema.safeParse({
        type: 'CLUES',
        title: '제목',
        items: [{ title: '단서', description: '' }],
      }).success,
    ).toBe(false);
  });
});

describe('RecapContentSchema', () => {
  it('전체 콘텐츠를 통과한다', () => {
    expect(RecapContentSchema.parse(validContent)).toEqual(validContent);
  });

  it('선택 섹션(맞춤형·미해결)이 모두 빈 배열이어도 통과한다', () => {
    expect(parse({ highlights: [], unfinishedStories: [] }).success).toBe(true);
  });

  it.each([
    ['episodeTitle', ''],
    ['episodeTitle', '   '],
    ['overview', '\n\t'],
  ])('%s 빈 문자열(%j)을 거부한다', (field, value) => {
    expect(parse({ [field]: value }).success).toBe(false);
  });

  it('빈 문단을 거부한다', () => {
    expect(parse({ narrative: ['문단', ' '] }).success).toBe(false);
  });

  it.each(['episodeTitle', 'overview', 'narrative', 'highlights', 'unfinishedStories'] as const)(
    '필수 필드 %s가 빠지면 거부한다',
    (field) => {
      const { [field]: _omitted, ...rest } = validContent;
      expect(RecapContentSchema.safeParse(rest).success).toBe(false);
    },
  );

  it('결과 문자열은 최대 길이까지만 허용한다', () => {
    const L = RECAP_TEXT_MAX_LENGTH;
    expect(parse({ episodeTitle: '가'.repeat(L.episodeTitle) }).success).toBe(true);
    expect(parse({ episodeTitle: '가'.repeat(L.episodeTitle + 1) }).success).toBe(false);
    expect(parse({ overview: '가'.repeat(L.overview + 1) }).success).toBe(false);
    expect(parse({ narrative: ['가'.repeat(L.narrativeParagraph)] }).success).toBe(true);
    expect(parse({ narrative: ['가'.repeat(L.narrativeParagraph + 1)] }).success).toBe(false);
    expect(
      parse({ unfinishedStories: [{ title: '가'.repeat(L.itemTitle + 1), description: '설명' }] })
        .success,
    ).toBe(false);
    expect(
      parse({
        unfinishedStories: [{ title: '제목', description: '가'.repeat(L.itemDescription + 1) }],
      }).success,
    ).toBe(false);
    expect(
      HighlightSchema.safeParse({
        type: 'CLUES',
        title: '가'.repeat(L.highlightTitle + 1),
        items: [item],
      }).success,
    ).toBe(false);
  });

  it('문단은 1~5개다', () => {
    expect(parse({ narrative: [] }).success).toBe(false);
    expect(parse({ narrative: ['하나'] }).success).toBe(true);
    expect(parse({ narrative: ['1', '2', '3', '4', '5'] }).success).toBe(true);
    expect(parse({ narrative: ['1', '2', '3', '4', '5', '6'] }).success).toBe(false);
  });

  it('맞춤형 콘텐츠는 최대 2개다', () => {
    expect(
      parse({
        highlights: [
          { type: 'RELATIONSHIPS', title: 'a', items: [item] },
          { type: 'JOURNEY', title: 'b', items: [item] },
          { type: 'CLUES', title: 'c', items: [item] },
        ],
      }).success,
    ).toBe(false);
  });

  it('같은 유형의 맞춤형 콘텐츠 중복을 거부한다', () => {
    expect(
      parse({
        highlights: [
          { type: 'CLUES', title: 'a', items: [item] },
          { type: 'CLUES', title: 'b', items: [item] },
        ],
      }).success,
    ).toBe(false);
  });

  it('아직 끝나지 않은 이야기는 최대 3개다', () => {
    expect(parse({ unfinishedStories: [item, item, item] }).success).toBe(true);
    expect(parse({ unfinishedStories: [item, item, item, item] }).success).toBe(false);
  });

  it('공백을 포함한 원문 텍스트를 바꾸지 않는다', () => {
    const result = parse({ episodeTitle: '  앞뒤 공백 ' });
    expect(result.success && result.data.episodeTitle).toBe('  앞뒤 공백 ');
  });
});
