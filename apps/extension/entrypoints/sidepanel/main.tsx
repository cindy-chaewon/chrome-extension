// 반드시 첫 import: Shared의 Zod 스키마가 정의되기 전에 Zod 설정을 적용한다.
import '@/lib/zod-config';
import '@/styles/globals.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { queryClient } from '@/lib/query-client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Side Panel root element (#root) was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
