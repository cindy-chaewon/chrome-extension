import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CalendarDateSchema,
  CoveredPeriodSchema,
  getKstToday,
  isValidCalendarDate,
  RequestedRangeSchema,
  toKstDate,
} from './range.js';

describe('isValidCalendarDate / CalendarDateSchema', () => {
  it.each(['2026-12-04', '2024-02-29', '2000-02-29', '2026-01-31', '2026-12-31'])(
    '실제 날짜 %s는 통과한다',
    (date) => {
      expect(isValidCalendarDate(date)).toBe(true);
      expect(CalendarDateSchema.safeParse(date).success).toBe(true);
    },
  );

  it.each([
    '2026-02-30',
    '2026-02-29', // 평년
    '1900-02-29', // 100의 배수(400의 배수 아님)
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-12-00',
    '2026-1-5',
    '2026/12/04',
    '2026-12-04T00:00:00Z',
    '',
  ])('존재하지 않거나 형식이 다른 %s는 거부한다', (date) => {
    expect(CalendarDateSchema.safeParse(date).success).toBe(false);
  });
});

describe('toKstDate', () => {
  it('UTC 15:00은 KST 다음 날 00:00이다', () => {
    expect(toKstDate(new Date('2026-12-03T14:59:59.999Z'))).toBe('2026-12-03');
    expect(toKstDate(new Date('2026-12-03T15:00:00.000Z'))).toBe('2026-12-04');
  });

  it('연말 경계도 KST로 계산한다', () => {
    expect(toKstDate(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
  });
});

describe('RequestedRangeSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 2026-12-04 12:00 KST
    vi.setSystemTime(new Date('2026-12-04T03:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ALL은 날짜 없이 통과한다', () => {
    expect(RequestedRangeSchema.parse({ type: 'ALL' })).toEqual({ type: 'ALL' });
  });

  it('ALL에 날짜 등 추가 필드가 있으면 거부한다', () => {
    expect(RequestedRangeSchema.safeParse({ type: 'ALL', startDate: '2026-12-01' }).success).toBe(
      false,
    );
  });

  it('CUSTOM 기간을 통과한다', () => {
    const range = { type: 'CUSTOM', startDate: '2026-11-25', endDate: '2026-12-01' };
    expect(RequestedRangeSchema.parse(range)).toEqual(range);
  });

  it('같은 날짜(하루)를 허용한다', () => {
    const range = { type: 'CUSTOM', startDate: '2026-12-04', endDate: '2026-12-04' };
    expect(RequestedRangeSchema.safeParse(range).success).toBe(true);
  });

  it('윤년 2월 29일을 허용한다', () => {
    const range = { type: 'CUSTOM', startDate: '2024-02-29', endDate: '2024-03-01' };
    expect(RequestedRangeSchema.safeParse(range).success).toBe(true);
  });

  it('시작일이 종료일보다 늦으면 거부한다', () => {
    const result = RequestedRangeSchema.safeParse({
      type: 'CUSTOM',
      startDate: '2026-12-02',
      endDate: '2026-12-01',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['endDate']);
  });

  it('존재하지 않는 날짜를 거부한다', () => {
    expect(
      RequestedRangeSchema.safeParse({
        type: 'CUSTOM',
        startDate: '2026-02-30',
        endDate: '2026-03-01',
      }).success,
    ).toBe(false);
  });

  it('KST 오늘 이후(미래) 종료일을 거부한다', () => {
    expect(
      RequestedRangeSchema.safeParse({
        type: 'CUSTOM',
        startDate: '2026-12-04',
        endDate: '2026-12-05',
      }).success,
    ).toBe(false);
  });

  it('필수 날짜가 빠지면 거부한다', () => {
    expect(
      RequestedRangeSchema.safeParse({ type: 'CUSTOM', startDate: '2026-12-01' }).success,
    ).toBe(false);
    expect(RequestedRangeSchema.safeParse({ type: 'SOME' }).success).toBe(false);
  });

  it('미래 판단은 선언 시점이 아니라 검증 시점의 KST 날짜를 쓴다 (자정 경계)', () => {
    const range = { type: 'CUSTOM', startDate: '2026-12-04', endDate: '2026-12-04' };

    // 2026-12-03 23:59:59 KST → 12-04는 아직 미래
    vi.setSystemTime(new Date('2026-12-03T14:59:59Z'));
    expect(getKstToday()).toBe('2026-12-03');
    expect(RequestedRangeSchema.safeParse(range).success).toBe(false);

    // 2026-12-04 00:00:00 KST → 오늘
    vi.setSystemTime(new Date('2026-12-03T15:00:00Z'));
    expect(getKstToday()).toBe('2026-12-04');
    expect(RequestedRangeSchema.safeParse(range).success).toBe(true);
  });
});

describe('CoveredPeriodSchema', () => {
  it('첫·마지막 메시지 시각과 메시지 수를 통과한다', () => {
    expect(
      CoveredPeriodSchema.safeParse({
        startAt: '2026-11-25T01:00:00Z',
        endAt: '2026-12-01T13:30:00Z',
        messageCount: 42,
      }).success,
    ).toBe(true);
  });

  it('시각을 알 수 없으면 null을 허용한다', () => {
    expect(
      CoveredPeriodSchema.safeParse({ startAt: null, endAt: null, messageCount: 1 }).success,
    ).toBe(true);
  });

  it('같은 시각(메시지 1개)을 허용한다', () => {
    expect(
      CoveredPeriodSchema.safeParse({
        startAt: '2026-12-04T01:00:00Z',
        endAt: '2026-12-04T01:00:00Z',
        messageCount: 1,
      }).success,
    ).toBe(true);
  });

  it('endAt이 startAt보다 이르면 거부한다', () => {
    expect(
      CoveredPeriodSchema.safeParse({
        startAt: '2026-12-02T00:00:00Z',
        endAt: '2026-12-01T00:00:00Z',
        messageCount: 3,
      }).success,
    ).toBe(false);
  });

  it.each([0, -1, 1.5])('messageCount %s는 거부한다', (messageCount) => {
    expect(
      CoveredPeriodSchema.safeParse({ startAt: null, endAt: null, messageCount }).success,
    ).toBe(false);
  });

  it('ISO 시각 형식이 아니면 거부한다', () => {
    expect(
      CoveredPeriodSchema.safeParse({ startAt: '2026-12-01', endAt: null, messageCount: 1 })
        .success,
    ).toBe(false);
  });
});
