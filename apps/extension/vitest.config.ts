import { defineConfig } from 'vitest/config';

// WXT 빌드와 별개로 순수 TypeScript 모듈(상태 규칙, Mock)만 Node에서 테스트한다.
export default defineConfig({
  resolve: {
    alias: { '@': import.meta.dirname },
  },
  test: {
    include: ['**/*.test.ts'],
    exclude: ['node_modules/**', '.output/**', '.wxt/**'],
  },
});
