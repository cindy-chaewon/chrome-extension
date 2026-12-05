import { z } from 'zod';
import { RecapContentSchema } from './content.js';
import { RecapInputMessageSchema } from './message.js';
import { NonBlankStringSchema } from './text.js';

/**
 * POST /api/recaps/generate 계약 (기술 명세 §4·§5).
 * Gemini에 넘기는 JSON Schema는 이 Zod와 조건이 다를 수 있으며(지원 키워드만 남김, 서버 gemini-response-schema.ts),
 * 서버는 Gemini 응답을 반드시 RecapContentSchema로 다시 검증한다.
 */

export const GenerateRecapRequestSchema = z.strictObject({
  messages: z.array(RecapInputMessageSchema).min(1, '대화가 비어 있습니다.'),
});

export const GenerateRecapResponseSchema = z.object({
  content: RecapContentSchema,
  /** 서버 생성 시각 (ISO 8601 UTC) */
  createdAt: z.iso.datetime(),
});

/**
 * 오류 코드. 발생 위치(RecapErrorSource)는 구분하되 UI는 이 목록 하나로 처리한다.
 * 화면 액션 매핑은 Extension이 기능명세서 "오류 유형별 처리" 표에 따라 정한다.
 */
export const RECAP_ERROR_CODES = [
  'COLLECTION_INCOMPLETE',
  'NO_MESSAGES_IN_RANGE',
  'NO_MESSAGES',
  'COMPLETENESS_UNKNOWN',
  'INPUT_TOO_LARGE',
  'NETWORK_ERROR',
  'PROVIDER_TIMEOUT',
  'INVALID_AI_RESPONSE',
  'RATE_LIMITED',
  'CONTENT_BLOCKED',
  'CONTEXT_CHANGED',
  'INVALID_REQUEST',
  'INTERNAL_ERROR',
] as const;

export const RecapErrorCodeSchema = z.enum(RECAP_ERROR_CODES);

/** COLLECTION: 대화 수집·검증 / SERVER: NestJS·Gemini / CLIENT: Extension의 네트워크 처리 */
export const RecapErrorSourceSchema = z.enum(['COLLECTION', 'SERVER', 'CLIENT']);

/** 서버가 반환하는 오류 응답. message는 디버깅용이며 사용자 문구는 Extension이 코드별로 정한다. */
export const RecapErrorResponseSchema = z.object({
  code: RecapErrorCodeSchema,
  message: NonBlankStringSchema,
});

export type GenerateRecapRequest = z.infer<typeof GenerateRecapRequestSchema>;
export type GenerateRecapResponse = z.infer<typeof GenerateRecapResponseSchema>;
export type RecapErrorCode = z.infer<typeof RecapErrorCodeSchema>;
export type RecapErrorSource = z.infer<typeof RecapErrorSourceSchema>;
export type RecapErrorResponse = z.infer<typeof RecapErrorResponseSchema>;
