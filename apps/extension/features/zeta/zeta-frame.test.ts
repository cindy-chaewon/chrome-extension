import { describe, expect, it } from 'vitest';
import { getChatFrameRunId, isChatFrameUrl } from './zeta-frame';

describe('zeta-frame', () => {
  it('채팅 iframe 주소만 인정한다', () => {
    expect(isChatFrameUrl('https://frame.pingpong.ai/v1/index.html#run=abc&host=x&locale=ko')).toBe(
      true,
    );
    expect(isChatFrameUrl('https://frame.pingpong.ai/v1/warm.html')).toBe(false);
    expect(isChatFrameUrl('https://www.google.com/recaptcha/api2/aframe')).toBe(false);
    expect(isChatFrameUrl('not a url')).toBe(false);
  });

  it('hash의 run 값을 꺼낸다', () => {
    expect(getChatFrameRunId('https://frame.pingpong.ai/v1/index.html#run=abc&host=x')).toBe('abc');
    expect(getChatFrameRunId('#run=xyz&locale=ko')).toBe('xyz');
    expect(getChatFrameRunId('https://frame.pingpong.ai/v1/index.html')).toBeNull();
    expect(getChatFrameRunId('#host=x')).toBeNull();
  });
});
