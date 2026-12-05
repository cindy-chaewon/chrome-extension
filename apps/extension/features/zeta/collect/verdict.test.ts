import type { RequestedRange } from '@previously-on/shared';
import { describe, expect, it } from 'vitest';
import type { CollectOutcome } from './collector';
import type { ParsedMessageRow } from './parse-message';
import { filterByRange } from './range-filter';
import { toRecapInput } from './to-recap-input';
import { judgeCollection } from './verdict';

/** 가상 메시지. at은 UTC ISO. KST = UTC + 9시간 */
function message(
  n: number,
  at: string | null,
  patch: Partial<ParsedMessageRow> = {},
): ParsedMessageRow {
  return {
    messageId: `message-MESSAGE-${8_203_690_000_000 - n}-k${n}`,
    observedIndex: n,
    time:
      at === null
        ? { status: 'UNAVAILABLE', reason: 'OUT_OF_RANGE' }
        : { status: 'OK', epochMs: Date.parse(at), source: 'MESSAGE_ID_RULE' },
    blocks: [
      { role: 'CHARACTER', speaker: 'A', paragraphs: [{ kind: 'DIALOGUE', text: `m${n}` }] },
    ],
    hasUnparsedContent: false,
    ...patch,
  };
}

// KST 12/4 23:59:59 · 12/5 00:00 · 12/5 23:59:59 · 12/6 00:00
const lastOfDec4 = message(1, '2026-12-04T14:59:59.999Z');
const startOfDec5 = message(2, '2026-12-04T15:00:00.000Z');
const endOfDec5 = message(3, '2026-12-05T14:59:59.999Z');
const startOfDec6 = message(4, '2026-12-05T15:00:00.000Z');
const all = [lastOfDec4, startOfDec5, endOfDec5, startOfDec6];

const ALL: RequestedRange = { type: 'ALL' };
const dec5: RequestedRange = { type: 'CUSTOM', startDate: '2026-12-05', endDate: '2026-12-05' };

function outcome(patch: Partial<CollectOutcome> = {}): CollectOutcome {
  return {
    status: 'DONE',
    stopReason: 'REACHED_FIRST_GUIDE',
    messages: all,
    evidence: { startBoundary: 'CONFIRMED', endBoundary: 'CONFIRMED', continuity: 'CONFIRMED' },
    contentChanged: false,
    stats: { steps: 3, durationMs: 1000, restored: true, newAfterStart: 0 },
    ...patch,
  };
}

const ids = (rows: ParsedMessageRow[]) => rows.map((row) => row.observedIndex);

describe('filterByRange', () => {
  it('직접 날짜는 KST [시작일 00:00, 종료일 다음 날 00:00)', () => {
    const result = filterByRange(all, dec5);
    expect(result.status === 'OK' && ids(result.messages)).toEqual([2, 3]);
  });

  it('전체는 날짜와 관계없이 모두 (시각을 몰라도 됨)', () => {
    const result = filterByRange([...all, message(5, null)], ALL);
    expect(result.status === 'OK' && result.messages).toHaveLength(5);
  });

  it('직접 날짜인데 시각을 모르는 메시지가 있으면 판단하지 않는다', () => {
    expect(filterByRange([...all, message(5, null)], dec5)).toEqual({ status: 'DATE_UNKNOWN' });
  });
});

describe('judgeCollection', () => {
  it('근거가 모두 확인되면 COMPLETE, 범위 메시지만 남긴다', () => {
    const judgement = judgeCollection(outcome({ stopReason: 'REACHED_RANGE_START' }), dec5);
    expect(judgement.verdict).toBe('COMPLETE');
    expect(judgement.error).toBeNull();
    expect(ids(judgement.messages)).toEqual([2, 3]);
  });

  it('시작 경계를 확인하지 못했으면(STUCK·상한) INCOMPLETE → COLLECTION_INCOMPLETE', () => {
    const judgement = judgeCollection(
      outcome({
        evidence: { startBoundary: 'MISSING', endBoundary: 'CONFIRMED', continuity: 'CONFIRMED' },
      }),
      ALL,
    );
    expect(judgement.verdict).toBe('INCOMPLETE');
    expect(judgement.error).toBe('COLLECTION_INCOMPLETE');
  });

  it('빈틈이 있으면 INCOMPLETE', () => {
    const judgement = judgeCollection(
      outcome({
        evidence: { startBoundary: 'CONFIRMED', endBoundary: 'CONFIRMED', continuity: 'MISSING' },
      }),
      ALL,
    );
    expect(judgement.verdict).toBe('INCOMPLETE');
  });

  it('범위 안 메시지의 본문을 읽지 못했으면 INCOMPLETE, 범위 밖이면 상관없다', () => {
    const broken = message(1, '2026-12-04T14:59:59.999Z', { hasUnparsedContent: true });
    expect(judgeCollection(outcome({ messages: [broken, ...all.slice(1)] }), dec5).verdict).toBe(
      'COMPLETE',
    );
    expect(judgeCollection(outcome({ messages: [broken, ...all.slice(1)] }), ALL).verdict).toBe(
      'INCOMPLETE',
    );
  });

  it('그림 메시지(imageOnly)는 범위 안 메시지에서 빼고 COMPLETE로 판정한다', () => {
    const image = message(1, '2026-12-04T14:59:59.999Z', { blocks: [], imageOnly: true });
    const judgement = judgeCollection(outcome({ messages: [image, ...all.slice(1)] }), ALL);
    expect(judgement.verdict).toBe('COMPLETE');
    expect(judgement.messages.some((m) => m.imageOnly)).toBe(false);
    expect(judgement.messages).toHaveLength(all.length - 1);
  });

  it('그림 메시지뿐이면 생성할 메시지가 없다 (NO_MESSAGES)', () => {
    const image = message(1, '2026-12-05T01:00:00.000Z', { blocks: [], imageOnly: true });
    expect(judgeCollection(outcome({ messages: [image] }), ALL).error).toBe('NO_MESSAGES');
  });

  it('같은 메시지 내용이 바뀌었거나 날짜를 판단할 수 없으면 UNKNOWN → COMPLETENESS_UNKNOWN', () => {
    expect(judgeCollection(outcome({ contentChanged: true }), ALL).error).toBe(
      'COMPLETENESS_UNKNOWN',
    );
    const dateUnknown = judgeCollection(outcome({ messages: [...all, message(5, null)] }), dec5);
    expect(dateUnknown.verdict).toBe('UNKNOWN');
    expect(dateUnknown.evidence.dates).toBe('UNKNOWN');
  });

  it('맨 아래가 응답 생성 중(끝 경계 UNKNOWN)이어도, 종료일 이후 메시지를 봤으면 지난 기간은 COMPLETE', () => {
    const generating = outcome({
      evidence: { startBoundary: 'CONFIRMED', endBoundary: 'UNKNOWN', continuity: 'CONFIRMED' },
    });
    expect(judgeCollection(generating, dec5).verdict).toBe('COMPLETE');
    expect(judgeCollection(generating, ALL).verdict).toBe('UNKNOWN');
  });

  it('확인됐지만 비어 있으면 생성하지 않는다: 전체 NO_MESSAGES, 기간 NO_MESSAGES_IN_RANGE', () => {
    expect(judgeCollection(outcome({ messages: [] }), ALL).error).toBe('NO_MESSAGES');
    const emptyDay: RequestedRange = {
      type: 'CUSTOM',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
    };
    const judgement = judgeCollection(outcome(), emptyDay);
    expect(judgement.verdict).toBe('COMPLETE');
    expect(judgement.error).toBe('NO_MESSAGES_IN_RANGE');
  });

  it('채팅방이 바뀌면 CONTEXT_CHANGED', () => {
    expect(judgeCollection(outcome({ status: 'ABORTED_CONTEXT_CHANGED' }), ALL).error).toBe(
      'CONTEXT_CHANGED',
    );
  });
});

describe('toRecapInput', () => {
  it('COMPLETE면 블록만 담은 요청과 실제 포함 기간을 만든다 (ID·시각·index 없음)', () => {
    const result = toRecapInput(judgeCollection(outcome(), dec5));
    expect(result).toEqual({
      status: 'READY',
      request: {
        messages: [
          {
            blocks: [
              { role: 'CHARACTER', speaker: 'A', paragraphs: [{ kind: 'DIALOGUE', text: 'm2' }] },
            ],
          },
          {
            blocks: [
              { role: 'CHARACTER', speaker: 'A', paragraphs: [{ kind: 'DIALOGUE', text: 'm3' }] },
            ],
          },
        ],
      },
      coveredPeriod: {
        startAt: '2026-12-04T15:00:00.000Z',
        endAt: '2026-12-05T14:59:59.999Z',
        messageCount: 2,
      },
    });
    expect(JSON.stringify(result)).not.toMatch(/message-MESSAGE|observedIndex|epochMs/);
  });

  it('COMPLETE가 아니거나 비어 있으면 만들지 않는다', () => {
    const incomplete = judgeCollection(
      outcome({
        evidence: { startBoundary: 'MISSING', endBoundary: 'CONFIRMED', continuity: 'CONFIRMED' },
      }),
      ALL,
    );
    expect(toRecapInput(incomplete)).toEqual({ status: 'BLOCKED', reason: 'NOT_READY' });
    expect(toRecapInput(judgeCollection(outcome({ messages: [] }), ALL)).status).toBe('BLOCKED');
  });

  it('전체 범위에서 시각을 모르는 메시지가 있어도 만들고, 기간 끝은 null', () => {
    const result = toRecapInput(
      judgeCollection(outcome({ messages: [...all, message(5, null)] }), ALL),
    );
    expect(result.status === 'READY' && result.coveredPeriod).toEqual({
      startAt: '2026-12-04T14:59:59.999Z',
      endAt: null,
      messageCount: 5,
    });
  });
});
