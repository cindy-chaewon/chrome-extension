import { type RecapContent, RecapContentSchema } from '@previously-on/shared';
import type { GeminiGenerateResult } from './gemini-api.js';
import { RecapFailure } from './recap-failure.js';

/** 콘텐츠 처리 제한으로 본다 (다시 시도해도 같은 결과일 가능성이 높아 "돌아가기") */
const BLOCKING_FINISH_REASONS = new Set([
  'SAFETY',
  'BLOCKLIST',
  'PROHIBITED_CONTENT',
  'SPII',
  'IMAGE_SAFETY',
]);

/**
 * Gemini 응답을 판정한다. STOP으로 끝난 응답만 성공 후보이며, 그 뒤 JSON parse와 Shared Zod 검증을 통과해야 한다.
 * MAX_TOKENS처럼 끝까지 생성되지 않은 응답은 내용이 일부 있어도 성공으로 처리하지 않는다.
 * JSON Schema 적합(=parse 가능한 JSON)과 Zod 통과는 구조 검증일 뿐, 이야기의 사실성은 보장하지 않는다.
 */
export function interpretGeminiResult(result: GeminiGenerateResult): RecapContent {
  if (result.blockReason) {
    throw new RecapFailure('CONTENT_BLOCKED', `Prompt blocked (${result.blockReason})`);
  }
  if (result.finishReason && BLOCKING_FINISH_REASONS.has(result.finishReason)) {
    throw new RecapFailure('CONTENT_BLOCKED', `Response blocked (${result.finishReason})`);
  }
  if (result.finishReason !== 'STOP') {
    throw new RecapFailure(
      'INVALID_AI_RESPONSE',
      `Incomplete response (${result.finishReason ?? 'no finish reason'})`,
    );
  }
  if (!result.text) {
    throw new RecapFailure('INVALID_AI_RESPONSE', 'Empty response');
  }

  let json: unknown;
  try {
    json = JSON.parse(result.text);
  } catch {
    throw new RecapFailure('INVALID_AI_RESPONSE', 'Response is not valid JSON');
  }
  const parsed = RecapContentSchema.safeParse(json);
  if (!parsed.success) {
    // 어떤 경로가 틀렸는지만 남긴다(값은 남기지 않는다).
    const paths = parsed.error.issues.map((issue) => issue.path.join('.') || '(root)').join(', ');
    throw new RecapFailure('INVALID_AI_RESPONSE', `Response does not match schema: ${paths}`);
  }
  return parsed.data;
}
