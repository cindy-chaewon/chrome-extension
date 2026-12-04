/**
 * 현재 탭의 제타 채팅방 인식 상태 (S-01-A~D, S-02 진입 조건).
 * Extension 전용 UI 상태다. 브라우저 API로 얻은 값을 담지만 shared에는 두지 않는다.
 */
export type RoomContext =
  /** S-01-A: 제타가 아닌 페이지 */
  | { status: 'NOT_ZETA' }
  /** S-01-B: 제타이지만 채팅방이 아님 */
  | { status: 'NOT_IN_ROOM' }
  /** S-01-C: 플롯 확인 중 */
  | { status: 'DETECTING' }
  /** S-01-D: 플롯을 찾지 못함 (다시 시도하기) */
  | { status: 'FAILED' }
  /** S-02 진입 가능 */
  | {
      status: 'READY';
      /** 채팅방 단위 구분용. 인증 수단이 아니며 외부 AI로 보내지 않는다. */
      roomId: string;
      /** 가져오지 못하면 null → '현재 채팅방'으로 표시 (F-09) */
      plotTitle: string | null;
      /** 메시지 날짜를 확인할 수 없으면 UNAVAILABLE → 직접 날짜 선택 비활성 (F-13) */
      dateSelection: 'AVAILABLE' | 'UNAVAILABLE';
      /** 이야기가 시작된 날(KST `YYYY-MM-DD`). 알 수 없으면 null (F-14) */
      firstPlayDate: string | null;
    };

export type RoomContextStatus = RoomContext['status'];

/** 플롯 제목을 가져오지 못했을 때 표시하는 이름 (F-09) */
export const UNKNOWN_PLOT_TITLE = '현재 채팅방';
