import type { HighlightType } from '@previously-on/shared';
import {
  BookOpen,
  Globe2,
  Hourglass,
  type LucideIcon,
  Map as MapIcon,
  Search,
  Sparkles,
  Star,
  Swords,
  Users,
} from 'lucide-react';

/** 맞춤형 콘텐츠 유형 → 섹션 아이콘 (Figma S-06-A 노트). 내부 유형 이름은 화면에 표시하지 않는다. */
export const HIGHLIGHT_ICONS: Record<HighlightType, LucideIcon> = {
  RELATIONSHIPS: Users,
  CONFLICTS: Swords,
  CLUES: Search,
  WORLD: Globe2,
  JOURNEY: MapIcon,
  MOMENTS: Star,
};

export const OVERVIEW_ICON = Sparkles;
export const NARRATIVE_ICON = BookOpen;
export const UNFINISHED_ICON = Hourglass;
