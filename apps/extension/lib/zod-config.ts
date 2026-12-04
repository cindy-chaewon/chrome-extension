import { z } from 'zod';

/**
 * Extension(MV3) CSP는 eval / new Function을 금지한다.
 * Zod는 스키마 정의 시점에 `new Function` 사용 가능 여부를 확인하는데, 실패해도 동작은 정상이지만
 * Chrome이 CSP 위반으로 기록한다. jitless로 이 확인을 건너뛴다.
 *
 * 스키마 정의(@previously-on/shared import)보다 먼저 실행되어야 하므로
 * 진입점(main.tsx)의 첫 import로 둔다.
 */
z.config({ jitless: true });
