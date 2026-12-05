import { RecapRateLimiter } from './recap-rate-limiter.js';

describe('RecapRateLimiter', () => {
  it('동시 생성은 1건까지만 허용하고, 해제하면 다시 받는다', () => {
    const limiter = new RecapRateLimiter(10);
    const release = limiter.acquire();
    expect(() => limiter.acquire()).toThrow(expect.objectContaining({ code: 'RATE_LIMITED' }));
    release();
    expect(limiter.activeCount).toBe(0);
    expect(() => limiter.acquire()).not.toThrow();
  });

  it('release를 여러 번 불러도 한 번만 반영된다', () => {
    const limiter = new RecapRateLimiter(10, 2);
    const first = limiter.acquire();
    limiter.acquire();
    first();
    first();
    expect(limiter.activeCount).toBe(1);
  });

  it('최근 1분 동안 시작한 생성 수를 제한하고, 1분이 지나면 풀린다', () => {
    let now = 0;
    const limiter = new RecapRateLimiter(2, 1, () => now);
    limiter.acquire()();
    now += 1_000;
    limiter.acquire()();
    now += 1_000;
    expect(() => limiter.acquire()).toThrow(expect.objectContaining({ code: 'RATE_LIMITED' }));
    now = 60_001;
    expect(() => limiter.acquire()).not.toThrow();
  });

  it('제한에 걸린 요청은 슬롯을 차지하지 않는다', () => {
    const limiter = new RecapRateLimiter(1);
    limiter.acquire()();
    expect(() => limiter.acquire()).toThrow();
    expect(limiter.activeCount).toBe(0);
  });
});
