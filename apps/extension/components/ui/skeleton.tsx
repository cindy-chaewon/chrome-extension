import type * as React from 'react';
import { cn } from '@/lib/utils';

/** 불러오는 중 자리 표시 (Figma S-03-D: bg/muted, radius/sm). 움직임 줄이기 설정이면 깜박이지 않는다. */
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('rounded-sm bg-muted motion-safe:animate-pulse', className)}
      {...props}
    />
  );
}

export { Skeleton };
