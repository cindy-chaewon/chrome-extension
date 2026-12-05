import { RecapFailure } from './recap-failure.js';

const WINDOW_MS = 60_000;

/**
 * 생성 요청량 제한 (메모리, 서버 전체 기준). 무료 등급 한도와 비용을 보호한다.
 * - 동시 생성은 `maxConcurrent`건까지
 * - 최근 1분 동안 시작한 생성은 `perMinute`건까지
 * 서버를 재시작하면 초기화된다. 공개 배포 전 접근 보호(인증 등)는 별도로 필요하다(README 체크리스트).
 *
 * `acquire()`가 돌려준 release는 성공·실패·취소·시간 초과·검증 실패 등 모든 종료 경로에서 호출해야 한다
 * (호출하는 쪽이 try/finally로 보장). 여러 번 불러도 한 번만 반영된다.
 * 참고: 취소 직후 슬롯이 풀리면 제공자 쪽 연산이 아직 남아 있어도 새 요청을 받을 수 있다. 분당 상한이 비용 상한 역할을 한다.
 */
export class RecapRateLimiter {
  private active = 0;
  private startedAt: number[] = [];

  constructor(
    private readonly perMinute: number,
    private readonly maxConcurrent = 1,
    private readonly now: () => number = Date.now,
  ) {}

  acquire(): () => void {
    const current = this.now();
    this.startedAt = this.startedAt.filter((time) => current - time < WINDOW_MS);
    if (this.active >= this.maxConcurrent) {
      throw new RecapFailure('RATE_LIMITED', 'Another generation is in progress');
    }
    if (this.startedAt.length >= this.perMinute) {
      throw new RecapFailure('RATE_LIMITED', 'Too many generation requests per minute');
    }
    this.active += 1;
    this.startedAt.push(current);

    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active -= 1;
    };
  }

  /** 진행 중인 생성 수 (테스트·진단용) */
  get activeCount(): number {
    return this.active;
  }
}
