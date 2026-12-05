import { RecapContentSchema } from '@previously-on/shared';
import { z } from 'zod';

/**
 * Gemini `responseJsonSchema`가 지원하는 JSON Schema 키워드 (@google/genai 3.7 타입 문서 기준).
 * 그 밖의 키워드(pattern, minLength, $schema 등)는 지원되지 않으므로 뺀다.
 */
const SUPPORTED_KEYWORDS = new Set([
  '$id',
  '$defs',
  '$ref',
  '$anchor',
  'type',
  'format',
  'title',
  'description',
  'enum',
  'items',
  'prefixItems',
  'minItems',
  'maxItems',
  'minimum',
  'maximum',
  'anyOf',
  'oneOf',
  'properties',
  'additionalProperties',
  'required',
  'propertyOrdering',
]);

/** 하위 스키마를 값으로 갖는 키워드: 키워드 이름이 아니라 그 안의 스키마를 다시 정리한다 */
const SCHEMA_MAP_KEYWORDS = new Set(['properties', '$defs']);

function pickSupported(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(pickSupported);
  if (typeof node !== 'object' || node === null) return node;
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (!SUPPORTED_KEYWORDS.has(key)) continue;
    if (SCHEMA_MAP_KEYWORDS.has(key) && typeof value === 'object' && value !== null) {
      result[key] = Object.fromEntries(
        Object.entries(value).map(([name, schema]) => [name, pickSupported(schema)]),
      );
    } else {
      result[key] = pickSupported(value);
    }
  }
  return result;
}

/**
 * Gemini에 보낼 응답 JSON Schema. Shared `RecapContentSchema`에서 만들어 구조(키·개수·유형 enum)를 맞춘다.
 * 빈 문자열 금지(pattern), 유형 중복 금지(refine)는 JSON Schema로 전달되지 않으므로
 * 서버가 응답을 반드시 `RecapContentSchema`로 다시 검증한다(DECISIONS D-19).
 */
export const RECAP_GEMINI_RESPONSE_SCHEMA = pickSupported(
  z.toJSONSchema(RecapContentSchema, { target: 'draft-2020-12' }),
);
