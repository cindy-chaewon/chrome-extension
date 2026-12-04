import { describe, expect, it } from 'vitest';
import { kstDateStartEpochMs } from './kst-time';

describe('kstDateStartEpochMs', () => {
  it('KST 00:00은 전날 15:00 UTC', () => {
    expect(kstDateStartEpochMs('2026-12-04')).toBe(Date.parse('2026-12-03T15:00:00Z'));
  });

  it('존재하지 않는 날짜는 null', () => {
    expect(kstDateStartEpochMs('2026-02-30')).toBeNull();
    expect(kstDateStartEpochMs('')).toBeNull();
  });
});
