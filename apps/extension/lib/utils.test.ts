import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cn, TYPOGRAPHY_TOKENS } from './utils';

describe('cn', () => {
  it('타이포그래피 토큰과 글자 색을 함께 유지한다', () => {
    expect(cn('text-button-md', 'text-primary-foreground')).toBe(
      'text-button-md text-primary-foreground',
    );
    expect(cn('text-caption text-tertiary')).toBe('text-caption text-tertiary');
  });

  it('타이포그래피 토큰끼리는 마지막 값만 남긴다', () => {
    expect(cn('text-button-md', 'text-title-sm')).toBe('text-title-sm');
  });

  it('globals.css의 --text-* 토큰을 모두 등록했다', () => {
    const css = readFileSync(new URL('../styles/globals.css', import.meta.url), 'utf8');
    // 크기 토큰만 (`--text-body: #…` 같은 색상 변수 제외)
    const defined = [...css.matchAll(/^\s*--text-([a-z-]+):\s*[\d.]+rem/gm)].map((m) => m[1]);
    expect([...TYPOGRAPHY_TOKENS].sort()).toEqual(defined.sort());
  });
});
