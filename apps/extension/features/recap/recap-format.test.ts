import { describe, expect, it } from 'vitest';
import { formatMonthDay, formatRecapRange, formatRequestedRange } from './recap-format';

const custom = (startDate: string, endDate: string) =>
  ({ type: 'CUSTOM', startDate, endDate }) as const;
const covered = (endAt: string | null) => ({ startAt: null, endAt, messageCount: 3 });

describe('formatRequestedRange (생성 중)', () => {
  it('처음부터 지금까지', () => {
    expect(formatRequestedRange({ type: 'ALL' })).toBe('처음부터 지금까지');
  });

  it('직접 날짜 선택은 결과 화면과 같은 표기', () => {
    expect(formatRequestedRange(custom('2026-11-25', '2026-12-01'))).toBe('2026.11.25 — 12.01');
  });
});

describe('formatRecapRange (결과·저장)', () => {
  it('같은 해 기간은 종료일의 연도를 생략한다', () => {
    expect(formatRecapRange(custom('2026-11-25', '2026-12-01'), covered(null))).toBe(
      '2026.11.25 — 12.01',
    );
  });

  it('연도가 다르면 양쪽 연도를 표시한다', () => {
    expect(formatRecapRange(custom('2025-12-30', '2026-01-02'), covered(null))).toBe(
      '2025.12.30 — 2026.01.02',
    );
  });

  it('하루', () => {
    expect(formatRecapRange(custom('2026-11-18', '2026-11-18'), covered(null))).toBe(
      '2026.11.18 하루의 이야기',
    );
  });

  it('처음부터: 마지막 메시지의 KST 날짜까지', () => {
    // 2026-11-20 22:10 KST
    expect(formatRecapRange({ type: 'ALL' }, covered('2026-11-20T13:10:00Z'))).toBe(
      '처음부터 2026.11.20까지',
    );
    // 2026-11-21 00:30 KST (UTC로는 11-20)
    expect(formatRecapRange({ type: 'ALL' }, covered('2026-11-20T15:30:00Z'))).toBe(
      '처음부터 2026.11.21까지',
    );
  });

  it('처음부터: 마지막 메시지 날짜를 모르면 생성 시점까지', () => {
    expect(formatRecapRange({ type: 'ALL' }, covered(null))).toBe('처음부터 생성 시점까지');
  });
});

describe('formatMonthDay', () => {
  it('KST 월·일', () => {
    expect(formatMonthDay('2026-12-04T03:00:00Z')).toBe('12월 4일');
    // 2026-12-02 00:10 KST
    expect(formatMonthDay('2026-12-01T15:10:00Z')).toBe('12월 2일');
  });
});
