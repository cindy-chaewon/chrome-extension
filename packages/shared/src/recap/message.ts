import { z } from 'zod';
import { NonBlankStringSchema } from './text.js';

/**
 * 서버(→ Gemini)로 보내는 대화 입력.
 * 배열 순서가 대화 순서다. Message ID, 시각, observedIndex, Room ID, HTML 등은 넣지 않으며
 * strict object로 정의 외 키를 거부한다.
 * DOM 수집 전용 타입(CollectedMessage, CollectionSession 등)은 Phase 03에 extension에 둔다.
 */

export const ParagraphKindSchema = z.enum(['ACTION', 'DIALOGUE', 'MIXED', 'UNKNOWN']);

export const ParagraphSchema = z.strictObject({
  kind: ParagraphKindSchema,
  text: NonBlankStringSchema,
});

export const MessageRoleSchema = z.enum(['NARRATION', 'CHARACTER', 'USER', 'UNKNOWN']);

export const MessageBlockSchema = z.strictObject({
  role: MessageRoleSchema,
  speaker: NonBlankStringSchema.nullable(),
  paragraphs: z.array(ParagraphSchema).min(1),
});

export const RecapInputMessageSchema = z.strictObject({
  blocks: z.array(MessageBlockSchema).min(1),
});

export type ParagraphKind = z.infer<typeof ParagraphKindSchema>;
export type Paragraph = z.infer<typeof ParagraphSchema>;
export type MessageRole = z.infer<typeof MessageRoleSchema>;
export type MessageBlock = z.infer<typeof MessageBlockSchema>;
export type RecapInputMessage = z.infer<typeof RecapInputMessageSchema>;
