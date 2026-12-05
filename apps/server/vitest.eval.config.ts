import { defineConfig } from 'vitest/config';

/**
 * 실제 Gemini 프롬프트 평가 전용 (scripts/eval-recap.eval.ts). `pnpm test`의 vitest.config.ts는 이 파일을 읽지 않는다.
 * 실행: pnpm --filter @previously-on/server eval:recap  (EVAL_ONLY=romance,short / EVAL_LONG=1 선택)
 */
export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['scripts/**/*.eval.ts'],
    reporters: ['verbose'],
  },
});
