import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PanelLayoutProps {
  header: ReactNode;
  children: ReactNode;
  /** 하단 고정 액션 영역. 없으면 렌더링하지 않는다. */
  footer?: ReactNode;
  /** 본문 영역 추가 클래스 (여백·정렬은 화면마다 다르다) */
  bodyClassName?: string;
}

/**
 * Side Panel 공통 뼈대: 헤더(고정) · 본문(스크롤) · 하단 액션(고정).
 * 패널 너비·높이가 바뀌어도 본문만 스크롤된다. 높이는 부모(flex 컨테이너)를 채운다.
 */
export function PanelLayout({ header, children, footer, bodyClassName }: PanelLayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {header}
      <main className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto', bodyClassName)}>
        {children}
      </main>
      {footer && (
        <footer className="flex shrink-0 flex-col gap-2 border-t border-border bg-background px-4 py-3">
          {footer}
        </footer>
      )}
    </div>
  );
}
