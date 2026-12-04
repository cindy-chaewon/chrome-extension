/** 제타 페이지 주소 해석 (기술 문서 §2: zeta-ai.io/{locale}/rooms/{roomId}) */

export const ZETA_ORIGIN = 'https://zeta-ai.io';

export type ZetaLocation =
  | { kind: 'NOT_ZETA' }
  | { kind: 'NOT_IN_ROOM' }
  | { kind: 'ROOM'; roomId: string };

const ROOM_PATH_PATTERN = /^\/(?:[a-z]{2}(?:-[a-zA-Z]{2,4})?\/)?rooms\/([A-Za-z0-9-]+)\/?$/;

/** `/ko/rooms/{roomId}` → roomId. 채팅방 경로가 아니면 null */
export function getRoomIdFromPath(path: string): string | null {
  return ROOM_PATH_PATTERN.exec(path)?.[1] ?? null;
}

/**
 * 탭 URL → 제타 위치. 다른 사이트의 URL은 배포 빌드에서 보이지 않으므로(tabs 권한 없음)
 * URL이 없거나 제타 주소가 아니면 모두 NOT_ZETA다.
 */
export function parseZetaLocation(url: string | null | undefined): ZetaLocation {
  if (!url) return { kind: 'NOT_ZETA' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { kind: 'NOT_ZETA' };
  }
  if (parsed.origin !== ZETA_ORIGIN) return { kind: 'NOT_ZETA' };
  const roomId = getRoomIdFromPath(parsed.pathname);
  return roomId ? { kind: 'ROOM', roomId } : { kind: 'NOT_IN_ROOM' };
}
