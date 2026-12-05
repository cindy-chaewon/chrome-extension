import type { RecapErrorCode, RequestedRange } from '@previously-on/shared';
import type { CollectOutcome, Evidence } from './collector';
import type { ParsedMessageRow } from './parse-message';
import { customRangeBounds, filterByRange } from './range-filter';

/**
 * 수집 결과의 완료 판정 (기술 문서 §3 "범위 및 완전성", "완료 판정 근거").
 *
 * - 근거: 선택 범위의 시작·끝 경계, 연속성(빈틈·순서), 범위 안 메시지의 파싱, 날짜 판정.
 * - MISSING(누락이 확인됨)이 하나라도 있으면 INCOMPLETE, 아니면 UNKNOWN(판단 불가)이 하나라도 있으면 UNKNOWN,
 *   모두 CONFIRMED면 COMPLETE.
 * - COMPLETE여도 범위 안 메시지가 없으면 생성하지 않는다(NO_MESSAGES / NO_MESSAGES_IN_RANGE).
 * - 스크롤 정지·시간 초과·메시지 수만으로는 COMPLETE가 되지 않는다(수집기가 시작 경계를 MISSING으로 둔다).
 * - 화자·문단 종류가 UNKNOWN인 것은 본문이 보존되므로 허용한다. 본문을 읽지 못한 부분(hasUnparsedContent)은 막는다.
 * - 글자 없는 그림 메시지(imageOnly)는 이야기 글이 아니므로 범위 안 메시지에서 뺀다(DECISIONS D-32).
 */

export type CollectionVerdict = 'COMPLETE' | 'INCOMPLETE' | 'UNKNOWN';

export interface CollectionJudgement {
  verdict: CollectionVerdict;
  evidence: {
    startBoundary: Evidence;
    endBoundary: Evidence;
    continuity: Evidence;
    parsing: Evidence;
    dates: Evidence;
  };
  /** 선택 범위의 메시지(오래된 순). 판정과 관계없이 확인용으로 채운다 */
  messages: ParsedMessageRow[];
  /** 생성을 막는 이유. null이면 생성 가능 */
  error: RecapErrorCode | null;
}

type JudgeableOutcome = Pick<CollectOutcome, 'status' | 'messages' | 'evidence' | 'contentChanged'>;

export function judgeCollection(
  outcome: JudgeableOutcome,
  range: RequestedRange,
): CollectionJudgement {
  const filtered = filterByRange(outcome.messages, range);
  const messages =
    filtered.status === 'OK' ? filtered.messages.filter((message) => !message.imageOnly) : [];

  const evidence: CollectionJudgement['evidence'] = {
    startBoundary: outcome.evidence.startBoundary,
    endBoundary: rangeEndBoundary(outcome, range),
    continuity: outcome.evidence.continuity,
    parsing: parsingEvidence(messages, outcome.contentChanged),
    dates: filtered.status === 'OK' ? 'CONFIRMED' : 'UNKNOWN',
  };

  if (outcome.status === 'ABORTED_CONTEXT_CHANGED') {
    return { verdict: 'UNKNOWN', evidence, messages, error: 'CONTEXT_CHANGED' };
  }

  const values = Object.values(evidence);
  const verdict: CollectionVerdict = values.includes('MISSING')
    ? 'INCOMPLETE'
    : values.includes('UNKNOWN')
      ? 'UNKNOWN'
      : 'COMPLETE';

  return { verdict, evidence, messages, error: errorFor(verdict, messages, outcome, range) };
}

/**
 * 선택 범위의 끝 경계. 수집기는 시작 시점의 맨 아래(최신)를 확인했는지 알려 준다.
 * 직접 날짜의 종료일이 그보다 이르면, 종료일 다음 날 이후 메시지를 본 것으로도 끝 경계를 확인할 수 있다
 * (맨 아래에서 응답 생성 중이어도 지난 기간의 끝은 확실하다).
 */
function rangeEndBoundary(outcome: JudgeableOutcome, range: RequestedRange): Evidence {
  if (outcome.evidence.endBoundary === 'CONFIRMED') return 'CONFIRMED';
  const bounds = customRangeBounds(range);
  const seenAfterEnd =
    bounds !== null &&
    outcome.messages.some(
      (message) => message.time.status === 'OK' && message.time.epochMs >= bounds.endExclusiveMs,
    );
  return seenAfterEnd ? 'CONFIRMED' : outcome.evidence.endBoundary;
}

function parsingEvidence(messages: readonly ParsedMessageRow[], contentChanged: boolean): Evidence {
  if (messages.some((message) => message.hasUnparsedContent || message.blocks.length === 0)) {
    return 'MISSING';
  }
  // 같은 메시지를 다시 읽었을 때 내용이 달랐다면 어느 쪽이 맞는지 알 수 없다
  return contentChanged ? 'UNKNOWN' : 'CONFIRMED';
}

function errorFor(
  verdict: CollectionVerdict,
  messages: readonly ParsedMessageRow[],
  outcome: JudgeableOutcome,
  range: RequestedRange,
): RecapErrorCode | null {
  if (verdict === 'INCOMPLETE') return 'COLLECTION_INCOMPLETE';
  if (verdict === 'UNKNOWN') return 'COMPLETENESS_UNKNOWN';
  if (messages.length > 0) return null;
  return range.type === 'ALL' || outcome.messages.length === 0
    ? 'NO_MESSAGES'
    : 'NO_MESSAGES_IN_RANGE';
}
