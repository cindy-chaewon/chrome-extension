import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoFull } from './logo-full';

type AppHeaderProps =
  /** S-01·S-02·S-03: 로고 */
  | { variant: 'brand' }
  /** S-05: 제목만 */
  | { variant: 'title'; title: string }
  /** S-06·S-07: 뒤로가기 + 제목 */
  | { variant: 'back'; title: string; onBack: () => void };

/** Side Panel 상단 고정 헤더 (Figma AppHeader) */
export function AppHeader(props: AppHeaderProps) {
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-border bg-background px-4 py-3">
      {props.variant === 'back' && (
        <Button variant="ghost" size="icon" onClick={props.onBack} aria-label="뒤로가기">
          <ChevronLeft aria-hidden="true" />
        </Button>
      )}
      <h1 className="flex min-w-0 flex-1 items-center">
        {props.variant === 'brand' ? (
          <LogoFull />
        ) : (
          <span className="truncate text-title-sm text-foreground">{props.title}</span>
        )}
      </h1>
    </header>
  );
}
