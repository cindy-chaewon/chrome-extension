import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Side Panel은 포커스가 자주 바뀌므로 포커스 시 자동 재요청을 끈다.
      refetchOnWindowFocus: false,
      // 재시도 정책은 기능별로 명시적으로 정한다.
      retry: false,
    },
    mutations: {
      // AI 생성 요청이 자동 재시도되어 비용이 발생하지 않도록 한다.
      retry: 0,
    },
  },
});
