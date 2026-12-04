import logoMarkUrl from '@/assets/images/logo-mark.svg';
import { cn } from '@/lib/utils';

/**
 * 헤더 로고: 심볼 24px + 워드마크 (Figma Design Tokens & Assets의 Logo/Full 원본 기준).
 * 워드마크는 이미지가 아니라 텍스트로 그린다(Pretendard).
 */
export function LogoFull({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <img src={logoMarkUrl} alt="" width={24} height={24} className="size-6 shrink-0" />
      <span className="inline-flex items-baseline gap-1 text-title-sm whitespace-nowrap">
        <span className="text-foreground">PREVIOUSLY</span>
        <span className="text-accent-foreground">ON</span>
      </span>
    </span>
  );
}
