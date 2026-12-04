import { lazy, Suspense } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { LiveApp } from '@/features/navigation/live-app';

/**
 * 개발 빌드에서만 화면 상태 메뉴(Mock)를 불러온다.
 * 프로덕션 빌드에서는 import.meta.env.DEV가 false로 치환되어 이 import가 번들에서 제거된다.
 */
const DevScreenPreview = import.meta.env.DEV
  ? lazy(() => import('@/features/dev-tools/dev-screen-preview'))
  : null;

export default function App() {
  return (
    <div className="flex h-dvh flex-col">
      {DevScreenPreview ? (
        <Suspense>
          <DevScreenPreview />
        </Suspense>
      ) : (
        <LiveApp />
      )}
      <Toaster />
    </div>
  );
}
