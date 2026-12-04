import {
  type GeneratedRecap,
  GeneratedRecapSchema,
  RECAP_SCHEMA_VERSION,
  type SavedRecap,
  SavedRecapSchema,
} from '@previously-on/shared';
import {
  allCoveredWithEndDate,
  allCoveredWithoutEndDate,
  allRange,
  customCovered,
  customRange,
  singleDayCovered,
  singleDayRange,
} from './ranges';
import {
  fullContent,
  longTextContent,
  noOptionalContent,
  unfinishedOnlyContent,
} from './recap-content';

/**
 * 생성·저장한 이야기 Mock (개발·테스트 전용). Figma S-03·S-06 예시를 바탕으로 한 가상 데이터.
 * roomId는 가상의 값이다.
 */

export const MOCK_ROOM_ID = 'mock-room-spies';
export const MOCK_PLOT_TITLE = '폐급 스파이들';

/** S-06 새로 생성한 이야기 ("12월 4일 생성") */
export const generatedRecap: GeneratedRecap = GeneratedRecapSchema.parse({
  id: '0b9d2f4e-6a1c-4c3b-9e7d-2f8a1b3c4d5e',
  roomId: MOCK_ROOM_ID,
  plotTitle: MOCK_PLOT_TITLE,
  requestedRange: customRange,
  coveredPeriod: customCovered,
  createdAt: '2026-12-04T03:00:00Z',
  content: fullContent,
  schemaVersion: RECAP_SCHEMA_VERSION,
});

/** S-06 선택 섹션 없음 + 플롯 제목 없음('현재 채팅방') + ALL(종료 날짜 미확인) */
export const generatedRecapMinimal: GeneratedRecap = GeneratedRecapSchema.parse({
  id: '5c1e7a9b-3d2f-4a8e-b6c4-9e0f1a2b3c4d',
  roomId: MOCK_ROOM_ID,
  plotTitle: null,
  requestedRange: allRange,
  coveredPeriod: allCoveredWithoutEndDate,
  createdAt: '2026-12-04T03:00:00Z',
  content: noOptionalContent,
  schemaVersion: RECAP_SCHEMA_VERSION,
});

/** S-06 긴 제목·긴 본문·최대 개수 (하루 범위) */
export const generatedRecapLongText: GeneratedRecap = GeneratedRecapSchema.parse({
  id: '9e2a4c6b-8d1f-4b3a-a5c7-e9f1b3d5a7c9',
  roomId: MOCK_ROOM_ID,
  plotTitle: MOCK_PLOT_TITLE,
  requestedRange: singleDayRange,
  coveredPeriod: singleDayCovered,
  createdAt: '2026-12-04T03:00:00Z',
  content: longTextContent,
  schemaVersion: RECAP_SCHEMA_VERSION,
});

/** S-03 목록 (Figma 카드 3개, 최근 저장 순) */
export const savedRecaps: SavedRecap[] = [
  {
    id: '7a3c9e1f-2b4d-4f6a-8c0e-1d3f5a7b9c2e',
    roomId: MOCK_ROOM_ID,
    plotTitle: MOCK_PLOT_TITLE,
    requestedRange: customRange,
    coveredPeriod: customCovered,
    createdAt: '2026-12-02T01:00:00Z',
    content: fullContent,
    schemaVersion: RECAP_SCHEMA_VERSION,
    savedAt: '2026-12-02T01:05:00Z',
  },
  {
    id: '9e2b4d6f-8a1c-4e3b-a5d7-0f2e4c6a8b1d',
    roomId: MOCK_ROOM_ID,
    plotTitle: MOCK_PLOT_TITLE,
    requestedRange: allRange,
    coveredPeriod: allCoveredWithEndDate,
    createdAt: '2026-11-20T13:30:00Z',
    content: {
      ...unfinishedOnlyContent,
      episodeTitle: '실패한 첫 번째 임무',
      overview:
        '첫 임무는 엉뚱한 금고를 여는 것으로 끝났다. 두 사람은 서로의 실수를 탓하며 다음 기회를 노리기로 했다.',
    },
    schemaVersion: RECAP_SCHEMA_VERSION,
    savedAt: '2026-11-20T13:35:00Z',
  },
  {
    id: '1f4a6c8e-0b2d-4a5c-9e7f-3b5d7f9a1c3e',
    roomId: MOCK_ROOM_ID,
    plotTitle: MOCK_PLOT_TITLE,
    requestedRange: singleDayRange,
    coveredPeriod: singleDayCovered,
    createdAt: '2026-11-18T14:50:00Z',
    content: {
      ...noOptionalContent,
      episodeTitle: '폐급들의 첫 만남',
      overview:
        '위조 신분증 한 장이 두 사람을 같은 파티장으로 이끌었다. 서로의 정체를 모른 채 첫 만남은 어색하게 끝났다.',
    },
    schemaVersion: RECAP_SCHEMA_VERSION,
    savedAt: '2026-11-18T14:55:00Z',
  },
].map((recap) => SavedRecapSchema.parse(recap));

/** S-07 저장한 이야기 상세 */
export const savedRecapDetail: SavedRecap = savedRecaps[0] as SavedRecap;
