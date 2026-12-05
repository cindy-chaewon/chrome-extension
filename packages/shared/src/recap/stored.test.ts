import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type GeneratedRecap, GeneratedRecapSchema, SavedRecapSchema } from './stored.js';

const generated: GeneratedRecap = {
  id: '3f6a2c1e-8b4d-4e7a-9c2f-1a5b6c7d8e9f',
  roomId: 'mock-room-1',
  plotTitle: '폐급 스파이들',
  requestedRange: { type: 'CUSTOM', startDate: '2026-11-25', endDate: '2026-12-01' },
  coveredPeriod: {
    // 2026-11-25 00:30 KST ~ 2026-12-01 23:30 KST
    startAt: '2026-11-24T15:30:00Z',
    endAt: '2026-12-01T14:30:00Z',
    messageCount: 48,
  },
  createdAt: '2026-12-02T01:00:00Z',
  content: {
    episodeTitle: '거짓말로 시작된 동맹',
    overview: '두 스파이는 함께 움직이기 시작했다.',
    narrative: ['첫 문단.', '둘째 문단.'],
    highlights: [],
    unfinishedStories: [],
  },
  schemaVersion: 1,
};

describe('GeneratedRecapSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T03:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('생성 결과를 통과한다', () => {
    expect(GeneratedRecapSchema.parse(generated)).toEqual(generated);
  });

  it('플롯 제목이 없으면 null을 허용한다', () => {
    expect(GeneratedRecapSchema.safeParse({ ...generated, plotTitle: null }).success).toBe(true);
  });

  it('ALL 범위는 포함 기간을 제한하지 않는다', () => {
    expect(
      GeneratedRecapSchema.safeParse({ ...generated, requestedRange: { type: 'ALL' } }).success,
    ).toBe(true);
  });

  it('id가 UUID가 아니거나 roomId가 비어 있으면 거부한다', () => {
    expect(GeneratedRecapSchema.safeParse({ ...generated, id: 'recap-1' }).success).toBe(false);
    expect(GeneratedRecapSchema.safeParse({ ...generated, roomId: ' ' }).success).toBe(false);
  });

  it('알 수 없는 schemaVersion을 거부한다', () => {
    expect(GeneratedRecapSchema.safeParse({ ...generated, schemaVersion: 2 }).success).toBe(false);
  });

  it('CUSTOM 범위 밖(KST 기준)의 메시지 시각을 거부한다', () => {
    // 2026-11-24 23:59 KST
    expect(
      GeneratedRecapSchema.safeParse({
        ...generated,
        coveredPeriod: { ...generated.coveredPeriod, startAt: '2026-11-24T14:59:00Z' },
      }).success,
    ).toBe(false);
    // 2026-12-02 00:00 KST
    expect(
      GeneratedRecapSchema.safeParse({
        ...generated,
        coveredPeriod: { ...generated.coveredPeriod, endAt: '2026-12-01T15:00:00Z' },
      }).success,
    ).toBe(false);
  });

  it('하루 범위에서 그날 KST 00:00~23:59 메시지를 통과한다', () => {
    expect(
      GeneratedRecapSchema.safeParse({
        ...generated,
        requestedRange: { type: 'CUSTOM', startDate: '2026-11-18', endDate: '2026-11-18' },
        coveredPeriod: {
          startAt: '2026-11-17T15:00:00Z',
          endAt: '2026-11-18T14:59:59Z',
          messageCount: 12,
        },
      }).success,
    ).toBe(true);
  });
});

describe('SavedRecapSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T03:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('저장 시각이 있는 스냅샷을 통과한다', () => {
    const saved = { ...generated, savedAt: '2026-12-02T01:05:00Z' };
    expect(SavedRecapSchema.parse(saved)).toEqual(saved);
  });

  it('savedAt이 없으면 거부한다', () => {
    expect(SavedRecapSchema.safeParse(generated).success).toBe(false);
  });

  it('savedAt이 createdAt보다 이르면 거부한다', () => {
    expect(
      SavedRecapSchema.safeParse({ ...generated, savedAt: '2026-12-02T00:59:59Z' }).success,
    ).toBe(false);
  });

  it('밀리초 표기가 달라도 시각 값으로 비교한다', () => {
    // createdAt '...01:00:00Z'보다 0.5초 늦지만 문자열로 비교하면 '.' < 'Z'라 이르다고 잘못 판단된다
    expect(
      SavedRecapSchema.safeParse({ ...generated, savedAt: '2026-12-02T01:00:00.500Z' }).success,
    ).toBe(true);
    expect(
      SavedRecapSchema.safeParse({ ...generated, savedAt: '2026-12-02T01:00:00.000Z' }).success,
    ).toBe(true);
    expect(
      SavedRecapSchema.safeParse({ ...generated, savedAt: '2026-12-02T00:59:59.999Z' }).success,
    ).toBe(false);
  });

  it('저장된 콘텐츠가 규칙을 어기면 거부한다', () => {
    expect(
      SavedRecapSchema.safeParse({
        ...generated,
        savedAt: '2026-12-02T01:05:00Z',
        content: { ...generated.content, episodeTitle: '' },
      }).success,
    ).toBe(false);
  });
});
