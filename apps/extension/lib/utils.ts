import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * styles/globals.css의 Figma 타이포그래피 토큰(--text-*).
 * tailwind-merge는 모르는 `text-*`를 글자 색으로 보기 때문에, 등록하지 않으면
 * `text-button-md`와 `text-primary-foreground`가 충돌한다고 판단해 크기 클래스를 지운다.
 * globals.css에 토큰을 추가하면 여기에도 추가한다.
 */
export const TYPOGRAPHY_TOKENS = [
  'display-lg',
  'title-lg',
  'title-md',
  'title-sm',
  'body-reading',
  'body-md',
  'body-md-strong',
  'body-sm',
  'caption',
  'caption-strong',
  'overline',
  'button-md',
] as const;

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: [...TYPOGRAPHY_TOKENS] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
