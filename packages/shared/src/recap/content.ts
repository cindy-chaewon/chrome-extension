import { z } from 'zod';
import { NonBlankStringSchema } from './text.js';

/**
 * 생성된 지난 이야기 콘텐츠 (기능명세서 6장, 기술 명세 §5 콘텐츠 계약).
 * 문장 수·사실성은 구조 검증으로 보장되지 않는다.
 */

/**
 * 결과 문자열 최대 길이 (Phase 04 실측, DECISIONS D-28).
 * 문체 기준이 아니라 비정상적으로 긴 출력을 막는 상한이다. 실측 최대값과 긴 텍스트 Mock보다 넉넉하게 잡는다
 * (넘으면 INVALID_AI_RESPONSE로 실패하고 다시 시도해야 하므로).
 */
export const RECAP_TEXT_MAX_LENGTH = {
  episodeTitle: 60,
  overview: 300,
  narrativeParagraph: 800,
  highlightTitle: 40,
  itemTitle: 60,
  itemDescription: 300,
} as const;

const text = (max: number) => NonBlankStringSchema.max(max);

export const HIGHLIGHT_TYPES = [
  'RELATIONSHIPS',
  'CONFLICTS',
  'CLUES',
  'WORLD',
  'JOURNEY',
  'MOMENTS',
] as const;

export const HighlightTypeSchema = z.enum(HIGHLIGHT_TYPES);

export const RecapItemSchema = z.object({
  title: text(RECAP_TEXT_MAX_LENGTH.itemTitle),
  description: text(RECAP_TEXT_MAX_LENGTH.itemDescription),
});

export const HighlightSchema = z.object({
  type: HighlightTypeSchema,
  /** 섹션 제목은 이야기에 맞게 생성된다 (예: "우리 사이의 변화"). */
  title: text(RECAP_TEXT_MAX_LENGTH.highlightTitle),
  items: z.array(RecapItemSchema).min(1).max(3),
});

export const RecapContentSchema = z.object({
  episodeTitle: text(RECAP_TEXT_MAX_LENGTH.episodeTitle),
  /** 한눈에 보는 지난 이야기 (1~2문장) */
  overview: text(RECAP_TEXT_MAX_LENGTH.overview),
  /** 우리의 지난 이야기 (1~5문단). 짧은 대화를 억지로 나누지 않도록 1문단을 허용한다(Phase 04 실측, D-28). */
  narrative: z.array(text(RECAP_TEXT_MAX_LENGTH.narrativeParagraph)).min(1).max(5),
  /** 맞춤형 콘텐츠: 서로 다른 유형 0~2개. 없으면 빈 배열이고 화면에서 섹션을 숨긴다. */
  highlights: z
    .array(HighlightSchema)
    .max(2)
    .refine(
      (highlights) => new Set(highlights.map((h) => h.type)).size === highlights.length,
      '같은 유형의 맞춤형 콘텐츠를 중복할 수 없습니다.',
    ),
  /** 아직 끝나지 않은 이야기 0~3개 */
  unfinishedStories: z.array(RecapItemSchema).max(3),
});

export type HighlightType = z.infer<typeof HighlightTypeSchema>;
export type RecapItem = z.infer<typeof RecapItemSchema>;
export type Highlight = z.infer<typeof HighlightSchema>;
export type RecapContent = z.infer<typeof RecapContentSchema>;
