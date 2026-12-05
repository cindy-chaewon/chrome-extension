import type { GenerateRecapRequest } from './api.js';

/**
 * 지난 이야기 생성 입력 상한 (기술 명세 §5 입력 크기).
 * 서버는 이 값을 넘는 요청을 INPUT_TOO_LARGE로 막고, Extension은 전송 전에 같은 기준으로 미리 확인한다.
 * Gemini 입력 토큰은 요청마다 세지 않고(호출이 2번이 되므로) 이 글자 수 상한으로 대신 제한한다.
 *
 * 잠정값: Phase 04 가상 fixture 실측(글자당 토큰 비율·응답 시간)과 모델 한도를 근거로 DECISIONS D-28에서 확정한다.
 */
export const MAX_RECAP_INPUT_CHARS = 120_000;

/** 생성 입력의 글자 수: 모든 문단 본문과 화자 이름의 길이 합 (JSON 구조 문자는 세지 않는다) */
export function countRecapInputChars(request: GenerateRecapRequest): number {
  let total = 0;
  for (const message of request.messages) {
    for (const block of message.blocks) {
      total += block.speaker?.length ?? 0;
      for (const paragraph of block.paragraphs) total += paragraph.text.length;
    }
  }
  return total;
}
