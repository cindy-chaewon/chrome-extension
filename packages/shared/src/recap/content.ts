import { z } from 'zod';
import { NonBlankStringSchema } from './text.js';

/**
 * 생성된 지난 이야기 콘텐츠 (기능명세서 6장, 기술 명세 §5 콘텐츠 계약).
 * 문장 수·사실성은 구조 검증으로 보장되지 않는다. 최대 문자열 길이는 Phase 04 실측 후 정한다.
 */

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
  title: NonBlankStringSchema,
  description: NonBlankStringSchema,
});

export const HighlightSchema = z.object({
  type: HighlightTypeSchema,
  /** 섹션 제목은 이야기에 맞게 생성된다 (예: "우리 사이의 변화"). */
  title: NonBlankStringSchema,
  items: z.array(RecapItemSchema).min(1).max(3),
});

export const RecapContentSchema = z.object({
  episodeTitle: NonBlankStringSchema,
  /** 한눈에 보는 지난 이야기 (1~2문장) */
  overview: NonBlankStringSchema,
  /** 우리의 지난 이야기 (2~5문단) */
  narrative: z.array(NonBlankStringSchema).min(2).max(5),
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
