import loadingUrl from '@/assets/images/previously-on-loading.svg';
import { cn } from '@/lib/utils';

/**
 * 로딩 애니메이션 (Figma Loading/StoryWeave, 원본 160×120, 2.4초 루프).
 * SVG 안의 CSS 애니메이션이 `<img>`에서도 동작하고, prefers-reduced-motion을 SVG가 처리한다.
 * 화면 문구가 상태를 설명하므로 장식 이미지로 둔다(alt="").
 */
export function StoryWeaveLoader({
  width = 160,
  className,
}: {
  /** 표시 너비(px). 높이는 원본 비율(4:3)로 맞춘다. */
  width?: number;
  className?: string;
}) {
  return (
    <img
      src={loadingUrl}
      alt=""
      width={width}
      height={(width * 3) / 4}
      className={cn('shrink-0', className)}
    />
  );
}
