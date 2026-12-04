import type { RequestedRange, SavedRecap } from '@previously-on/shared';
import type { RecapError } from './recap-error';

/** S-05 생성 진행 상태. 진행률·단계는 표시하지 않는다 (순환 문구는 실제 단계와 무관). */
export type GenerationState =
  | { status: 'IN_PROGRESS'; range: RequestedRange }
  | { status: 'FAILED'; range: RequestedRange; error: RecapError };

/** S-05 순환 문구 (Figma, 약 3초 간격) */
export const GENERATION_PROGRESS_MESSAGES = [
  '함께한 순간들을 모으고 있어요.',
  '이야기의 흐름을 확인하고 있어요.',
  '우리가 만들어 온 이야기를 엮고 있어요.',
] as const;

/**
 * S-06 저장 상태.
 * - UNAVAILABLE STORAGE_FULL: chrome.storage.local 용량 부족 (S-06-D)
 * 과제 범위에서는 기록 보호 조건으로 저장을 막지 않는다 (DECISIONS D-22).
 */
export type SaveState =
  | { status: 'IDLE' }
  | { status: 'SAVING' }
  | { status: 'SAVED' }
  | { status: 'FAILED' }
  | { status: 'UNAVAILABLE'; reason: 'STORAGE_FULL' };

/** S-03 저장한 이야기 목록 상태 */
export type SavedListState =
  | { status: 'LOADING' }
  | { status: 'ERROR' }
  | { status: 'SUCCESS'; recaps: SavedRecap[] };
