import { describe, expect, it } from 'vitest';
import { toReadyRoom } from './frame-room-info';
import type { FrameRoomInfo } from './messages';

const base: FrameRoomInfo = {
  runId: 'run-1',
  plotTitle: '주찬영',
  visibleMessageCount: 15,
  visibleTimesParsed: true,
  firstGuideVisible: false,
  // 2026-12-03T15:39:37Z = 2026-12-04 00:39 KST
  oldestVisibleEpochMs: Date.UTC(2026, 11, 3, 15, 39, 37),
};

describe('toReadyRoom', () => {
  it('제목과 날짜 선택 가능 여부를 정한다', () => {
    expect(toReadyRoom('room-1', base)).toEqual({
      status: 'READY',
      roomId: 'room-1',
      plotTitle: '주찬영',
      dateSelection: 'AVAILABLE',
      firstPlayDate: null,
    });
  });

  it('맨 처음 안내가 보이면 가장 오래된 메시지의 KST 날짜가 최초 플레이일', () => {
    expect(toReadyRoom('room-1', { ...base, firstGuideVisible: true }).firstPlayDate).toBe(
      '2026-12-04',
    );
  });

  it('시각을 복원하지 못하면 날짜 선택 불가, 제목이 없으면 null', () => {
    const room = toReadyRoom('room-1', { ...base, visibleTimesParsed: false, plotTitle: null });
    expect(room.dateSelection).toBe('UNAVAILABLE');
    expect(room.plotTitle).toBeNull();
  });
});
