import {
  type CoveredPeriod,
  CoveredPeriodSchema,
  type GenerateRecapRequest,
  GenerateRecapRequestSchema,
} from '@previously-on/shared';
import type { CollectionJudgement } from './verdict';

export type RecapInputResult =
  | { status: 'READY'; request: GenerateRecapRequest; coveredPeriod: CoveredPeriod }
  /**
   * 생성하지 않는다. NOT_READY: 판정이 COMPLETE가 아니거나 메시지가 없음.
   * SCHEMA_MISMATCH: 요청 Schema 검증 실패(파서가 빈 문단을 만들지 않으므로 생기면 버그)
   */
  | { status: 'BLOCKED'; reason: 'NOT_READY' | 'SCHEMA_MISMATCH' };

/**
 * 완료 판정이 COMPLETE이고 범위 안 메시지가 있을 때만 서버 요청(`GenerateRecapRequest`)을 만든다.
 * - 보내는 것: 메시지 순서(배열 순서)와 블록(역할·화자·문단)만. 메시지 ID·시각·행 index·Room ID·HTML은 넣지 않는다.
 * - shared Schema로 검증한다(strict object라 정의 밖 키가 섞이면 실패).
 * - 실제 포함된 기간(coveredPeriod)은 결과 화면의 범위 표기에 쓴다. 시각을 모르면 null.
 */
export function toRecapInput(judgement: CollectionJudgement): RecapInputResult {
  const ready =
    judgement.verdict === 'COMPLETE' && judgement.error === null && judgement.messages.length > 0;
  if (!ready) return { status: 'BLOCKED', reason: 'NOT_READY' };

  const request = GenerateRecapRequestSchema.safeParse({
    messages: judgement.messages.map((message) => ({ blocks: message.blocks })),
  });

  const first = judgement.messages[0]?.time;
  const last = judgement.messages.at(-1)?.time;
  const coveredPeriod = CoveredPeriodSchema.safeParse({
    startAt: first?.status === 'OK' ? new Date(first.epochMs).toISOString() : null,
    endAt: last?.status === 'OK' ? new Date(last.epochMs).toISOString() : null,
    messageCount: judgement.messages.length,
  });
  if (!request.success || !coveredPeriod.success) {
    return { status: 'BLOCKED', reason: 'SCHEMA_MISMATCH' };
  }
  return { status: 'READY', request: request.data, coveredPeriod: coveredPeriod.data };
}
