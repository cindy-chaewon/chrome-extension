import type { RecapErrorCode } from '@previously-on/shared';
import type { RecapErrorAction } from '@/features/recap/recap-error';

/**
 * S-05 문구.
 * Figma S-05-E에는 "대화 수집 불완전" 예시 문구 하나만 있다("같은 레이아웃에 제목·설명·CTA만 교체").
 * 나머지 오류 문구는 기능명세서 오류 유형별 처리 표에 맞춰 정했다(사용자 확인, DECISIONS D-23).
 * 서버가 준 message는 화면에 보이지 않는다.
 */
export const GENERATION_ERROR_COPY: Record<RecapErrorCode, { title: string; description: string }> =
  {
    /** Figma S-05-E */
    COLLECTION_INCOMPLETE: {
      title: '이야기를 모두 가져오지 못했어요.',
      description: '대화를 불러오는 중 문제가 생겼어요.\n다시 시도해 주세요.',
    },
    NO_MESSAGES_IN_RANGE: {
      title: '이 기간에는 함께한 이야기가 없어요.',
      description: '다른 기간을 선택해 주세요.',
    },
    NO_MESSAGES: {
      title: '아직 함께한 이야기가 없어요.',
      description: '캐릭터와 이야기를 나눈 뒤\n다시 만들어 주세요.',
    },
    COMPLETENESS_UNKNOWN: {
      title: '이야기를 모두 모았는지 확인하지 못했어요.',
      description: '기간을 조금 좁혀서\n다시 선택해 주세요.',
    },
    INPUT_TOO_LARGE: {
      title: '한 번에 담기에는 이야기가 너무 길어요.',
      description: '기간을 조금 줄여서\n다시 선택해 주세요.',
    },
    NETWORK_ERROR: {
      title: '연결이 원활하지 않아요.',
      description: '인터넷 연결을 확인하고\n다시 시도해 주세요.',
    },
    PROVIDER_TIMEOUT: {
      title: '이야기를 엮는 데 시간이 너무 오래 걸렸어요.',
      description: '잠시 후 다시 시도해 주세요.',
    },
    INVALID_AI_RESPONSE: {
      title: '이야기를 제대로 엮지 못했어요.',
      description: '잠시 후 다시 시도해 주세요.',
    },
    RATE_LIMITED: {
      title: '지금은 이야기를 만들 수 없어요.',
      description: '요청이 많아 잠시 쉬어 가요.\n잠시 후 다시 만들어 주세요.',
    },
    CONTENT_BLOCKED: {
      title: '이 대화로는 지난 이야기를 만들 수 없어요.',
      description: 'AI가 처리할 수 없는 내용이 포함되어 있어요.',
    },
    /** 실제로는 오류 화면 대신 작업 종료 + Toast (GENERATION_TOAST.contextChanged) */
    CONTEXT_CHANGED: {
      title: '채팅방이 바뀌었어요.',
      description: '지금 채팅방에서 다시 만들어 주세요.',
    },
    INVALID_REQUEST: {
      title: '요청을 처리하지 못했어요.',
      description: '잠시 후 다시 시도해 주세요.',
    },
    INTERNAL_ERROR: {
      title: '일시적인 문제가 생겼어요.',
      description: '잠시 후 다시 시도해 주세요.',
    },
  };

/** 오류 액션 버튼 (Figma S-05-E, 기능명세서) */
export const GENERATION_ERROR_ACTION_LABELS: Record<RecapErrorAction, string> = {
  RETRY: '다시 시도',
  RESELECT_RANGE: '범위 다시 선택',
  GO_BACK: '돌아가기',
};

/** S-05 Toast. Figma는 "만들기 취소 → S-02 + 토스트", "채팅방 변경 → 작업 종료 + 토스트"만 정해 문구를 따로 정했다(사용자 확인, D-23) */
export const GENERATION_TOAST = {
  canceled: '지난 이야기 만들기를 취소했어요.',
  contextChanged: '채팅방이 바뀌어 지난 이야기 만들기를 멈췄어요.',
} as const;

/** S-05-A 자동 스크롤 안내 (Figma AutoScrollAlert) */
export const AUTO_SCROLL_NOTICE = {
  title: '이전 대화를 불러오기 위해\n채팅창이 자동으로 움직여요.',
  description: '이야기를 모으는 동안 채팅창을 그대로 두어 주세요.',
} as const;
