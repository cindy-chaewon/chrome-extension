import { describe, expect, it } from 'vitest';
import { getRoomIdFromPath, parseZetaLocation } from './zeta-url';

const ROOM = '2f2635e0-d664-4f09-90a0-34a6b30ac814';

describe('parseZetaLocation', () => {
  it('채팅방 주소에서 roomId를 꺼낸다', () => {
    expect(parseZetaLocation(`https://zeta-ai.io/ko/rooms/${ROOM}`)).toEqual({
      kind: 'ROOM',
      roomId: ROOM,
    });
    expect(parseZetaLocation(`https://zeta-ai.io/rooms/${ROOM}/?tab=1`)).toEqual({
      kind: 'ROOM',
      roomId: ROOM,
    });
  });

  it('제타지만 채팅방이 아니면 NOT_IN_ROOM', () => {
    expect(parseZetaLocation('https://zeta-ai.io/ko')).toEqual({ kind: 'NOT_IN_ROOM' });
    expect(parseZetaLocation(`https://zeta-ai.io/ko/rooms/${ROOM}/settings`)).toEqual({
      kind: 'NOT_IN_ROOM',
    });
  });

  it('URL이 없거나 다른 사이트면 NOT_ZETA', () => {
    expect(parseZetaLocation(undefined)).toEqual({ kind: 'NOT_ZETA' });
    expect(parseZetaLocation('https://www.google.com/search?q=zeta')).toEqual({ kind: 'NOT_ZETA' });
    expect(parseZetaLocation(`https://evil.example/zeta-ai.io/ko/rooms/${ROOM}`)).toEqual({
      kind: 'NOT_ZETA',
    });
    expect(parseZetaLocation('chrome://extensions')).toEqual({ kind: 'NOT_ZETA' });
  });

  it('경로만으로도 roomId를 꺼낸다', () => {
    expect(getRoomIdFromPath(`/ko/rooms/${ROOM}`)).toBe(ROOM);
    expect(getRoomIdFromPath('/ko/plots/abc')).toBeNull();
  });
});
