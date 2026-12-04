/**
 * 제타 채팅 iframe 식별 (2026-12-05 사용자 콘솔 확인, 기술 문서 §2).
 * 채팅은 `https://frame.pingpong.ai/v1/index.html#run=…&host=…&locale=…`이고,
 * 같은 origin의 `/v1/warm.html`(숨은 프레임)은 대상이 아니다.
 */
export const CHAT_FRAME_ORIGIN = 'https://frame.pingpong.ai';
export const CHAT_FRAME_PATH = '/v1/index.html';

/** iframe src 또는 location.hash에서 run 값을 꺼낸다. 없으면 null */
export function getChatFrameRunId(hashOrUrl: string): string | null {
  const hash = hashOrUrl.includes('#') ? hashOrUrl.slice(hashOrUrl.indexOf('#') + 1) : '';
  const run = new URLSearchParams(hash).get('run');
  return run ? run : null;
}

/** 채팅 iframe 주소인지 (warm.html 등 다른 경로 제외) */
export function isChatFrameUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.origin === CHAT_FRAME_ORIGIN && parsed.pathname === CHAT_FRAME_PATH;
  } catch {
    return false;
  }
}
