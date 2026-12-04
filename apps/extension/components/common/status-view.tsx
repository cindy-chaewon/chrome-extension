import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface StatusViewProps {
  /** 64px 원 안의 28px 아이콘 (Figma Placeholder/ICON) */
  icon?: LucideIcon;
  /** 아이콘 대신 보여 줄 일러스트 (예: 로딩 애니메이션) */
  illustration?: ReactNode;
  title: string;
  /** 줄바꿈(\n)은 그대로 표시한다 (Figma 문구의 줄 나눔) */
  description?: string;
  /** 설명 아래 버튼 (S-01·S-03). S-05 오류처럼 하단 고정 버튼은 PanelLayout footer에 둔다. */
  action?: ReactNode;
  /** 진행 중 안내처럼 보조기술에 바로 읽혀야 하면 true (role="status") */
  live?: boolean;
  className?: string;
}

/**
 * 아이콘 + 제목 + 설명 + 액션의 가운데 정렬 상태 화면.
 * S-01 진입 안내, S-03 빈 상태·조회 실패, S-05 오류가 같은 구조를 쓴다 (Figma EntryStatusView · StatusView).
 */
export function StatusView({
  icon: Icon,
  illustration,
  title,
  description,
  action,
  live = false,
  className,
}: StatusViewProps) {
  return (
    <section
      role={live ? 'status' : undefined}
      aria-live={live ? 'polite' : undefined}
      className={cn(
        'flex flex-1 flex-col items-center justify-center gap-4 px-8 py-5 text-center',
        className,
      )}
    >
      {illustration}
      {Icon && !illustration && (
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-popover">
          <Icon aria-hidden="true" className="size-7 text-accent-foreground" />
        </span>
      )}
      <h2 className="w-full text-title-md text-foreground">{title}</h2>
      {description && (
        <p className="w-full text-body-sm whitespace-pre-line text-muted-foreground">
          {description}
        </p>
      )}
      {action}
    </section>
  );
}
