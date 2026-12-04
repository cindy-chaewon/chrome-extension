import {
  GeneratedRecapSchema,
  HIGHLIGHT_TYPES,
  RECAP_ERROR_CODES,
  RecapContentSchema,
  SavedRecapSchema,
} from '@previously-on/shared';
import { describe, expect, it } from 'vitest';
import { validateRangeSelection } from '@/features/range/range-selection';
import { RECAP_ERROR_ACTIONS } from '@/features/recap/recap-error';
import * as ranges from './ranges';
import * as content from './recap-content';
import * as recaps from './recaps';
import { entryRoomContexts, roomReady } from './room-context';
import * as screens from './screen-states';

describe('콘텐츠 Mock', () => {
  const contents = [
    content.fullContent,
    content.noOptionalContent,
    content.highlightsOnlyContent,
    content.unfinishedOnlyContent,
    content.worldMomentsContent,
    content.longTextContent,
  ];

  it('모든 콘텐츠가 RecapContentSchema를 통과한다', () => {
    for (const c of contents) expect(RecapContentSchema.safeParse(c).success).toBe(true);
  });

  it('필수 케이스를 포함한다', () => {
    expect(content.fullContent.highlights).toHaveLength(2);
    expect(content.fullContent.unfinishedStories.length).toBeGreaterThan(0);
    expect(content.noOptionalContent.highlights).toHaveLength(0);
    expect(content.noOptionalContent.unfinishedStories).toHaveLength(0);
    expect(content.highlightsOnlyContent.unfinishedStories).toHaveLength(0);
    expect(content.unfinishedOnlyContent.highlights).toHaveLength(0);
    expect(content.longTextContent.narrative).toHaveLength(5);
  });

  it('콘텐츠 Mock 전체가 6개 Highlight 유형을 모두 다룬다', () => {
    const used = new Set(contents.flatMap((c) => c.highlights.map((h) => h.type)));
    expect([...used].sort()).toEqual([...HIGHLIGHT_TYPES].sort());
    expect(Object.keys(content.highlightSamples).sort()).toEqual([...HIGHLIGHT_TYPES].sort());
  });
});

describe('범위 Mock', () => {
  it('ALL(종료 날짜 확인/미확인), CUSTOM 기간, 하루를 포함한다', () => {
    expect(ranges.allRange).toEqual({ type: 'ALL' });
    expect(ranges.allCoveredWithEndDate.endAt).not.toBeNull();
    expect(ranges.allCoveredWithoutEndDate.endAt).toBeNull();
    expect(ranges.customRange).toMatchObject({ type: 'CUSTOM' });
    expect(ranges.singleDayRange).toMatchObject({
      type: 'CUSTOM',
      startDate: '2026-11-18',
      endDate: '2026-11-18',
    });
  });
});

describe('이야기 Mock', () => {
  it('생성 결과가 GeneratedRecapSchema를 통과한다', () => {
    for (const r of [recaps.generatedRecap, recaps.generatedRecapMinimal]) {
      expect(GeneratedRecapSchema.safeParse(r).success).toBe(true);
    }
  });

  it('저장 목록 3개가 SavedRecapSchema를 통과하고 ID가 겹치지 않는다', () => {
    expect(recaps.savedRecaps).toHaveLength(3);
    for (const r of recaps.savedRecaps) expect(SavedRecapSchema.safeParse(r).success).toBe(true);
    expect(new Set(recaps.savedRecaps.map((r) => r.id)).size).toBe(3);
  });

  it('저장 목록은 ALL·CUSTOM·하루 범위를 모두 포함한다', () => {
    const types = recaps.savedRecaps.map((r) =>
      r.requestedRange.type === 'ALL'
        ? 'ALL'
        : r.requestedRange.startDate === r.requestedRange.endDate
          ? 'DAY'
          : 'CUSTOM',
    );
    expect(types.sort()).toEqual(['ALL', 'CUSTOM', 'DAY']);
  });
});

describe('화면 상태 Mock', () => {
  it('S-01 진입 4가지 상태', () => {
    expect(entryRoomContexts.map((r) => r.status)).toEqual([
      'NOT_ZETA',
      'NOT_IN_ROOM',
      'DETECTING',
      'FAILED',
    ]);
    expect(screens.entryScreens).toHaveLength(4);
  });

  it('S-02 범위 선택 Mock은 의도한 검증 결과를 낸다', () => {
    const context = {
      dateSelection: roomReady.dateSelection,
      firstPlayDate: roomReady.firstPlayDate,
      today: '2026-12-04',
    };
    const check = (key: keyof typeof screens.rangeSelections) =>
      validateRangeSelection(screens.rangeSelections[key], context);

    expect(check('all').ok).toBe(true);
    expect(check('customValid').ok).toBe(true);
    expect(check('singleDay').ok).toBe(true);
    expect(check('customEmpty')).toMatchObject({ ok: false });
    expect(check('endBeforeStart')).toMatchObject({
      ok: false,
      errors: [{ code: 'END_BEFORE_START' }],
    });
    expect(check('futureDate')).toMatchObject({ ok: false, errors: [{ code: 'FUTURE_DATE' }] });
    expect(check('beforeFirstPlay')).toMatchObject({
      ok: false,
      errors: [{ code: 'BEFORE_FIRST_PLAY' }],
    });
  });

  it('S-03 목록·빈 목록·로딩·오류', () => {
    expect(Object.keys(screens.homeSavedScreens).sort()).toEqual([
      'empty',
      'error',
      'list',
      'loading',
    ]);
  });

  it('S-05 진행 상태와 모든 오류 코드 상태', () => {
    expect(Object.keys(screens.generationErrorScreens).sort()).toEqual(
      [...RECAP_ERROR_CODES].sort(),
    );
    for (const code of RECAP_ERROR_CODES) expect(RECAP_ERROR_ACTIONS[code]).toBeDefined();
  });

  it('S-06 전체·선택 섹션 없음·저장 완료·저장 실패·저장 불가', () => {
    const r = screens.resultScreens;
    expect(r.full.recap.content.highlights.length).toBeGreaterThan(0);
    expect(r.noOptionalContent.recap.content.highlights).toHaveLength(0);
    expect(r.saved.save.status).toBe('SAVED');
    expect(r.saveFailed.save.status).toBe('FAILED');
    expect(r.storageFull.save).toEqual({ status: 'UNAVAILABLE', reason: 'STORAGE_FULL' });
  });

  it('S-07 상세는 저장한 이야기 스냅샷이다', () => {
    expect(SavedRecapSchema.safeParse(screens.savedDetailScreens.detail.recap).success).toBe(true);
  });
});
