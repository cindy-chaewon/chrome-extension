import type { Screen } from '@/features/navigation/screen';
import {
  entryScreens,
  generatingScreens,
  generationErrorScreens,
  homeCreateScreens,
  homeSavedScreens,
  resultScreens,
  savedDetailScreens,
} from './screen-states';

/** 개발용 화면 상태 메뉴의 항목 (화면 ID별 그룹). 개발 빌드에서만 쓴다. */
export interface ScreenCatalogGroup {
  label: string;
  items: { key: string; label: string; screen: Screen }[];
}

const toItems = (prefix: string, screens: Record<string, Screen>) =>
  Object.entries(screens).map(([name, screen]) => ({
    key: `${prefix}:${name}`,
    label: name,
    screen,
  }));

export const screenCatalog: ScreenCatalogGroup[] = [
  {
    label: 'S-01 서비스 진입',
    items: entryScreens.map((screen) => ({
      key: `S-01:${screen.id === 'ENTRY' ? screen.room.status : ''}`,
      label: screen.id === 'ENTRY' ? screen.room.status : screen.id,
      screen,
    })),
  },
  { label: 'S-02 만들기', items: toItems('S-02', homeCreateScreens) },
  { label: 'S-03 저장한 이야기', items: toItems('S-03', homeSavedScreens) },
  {
    label: 'S-05 생성 진행',
    items: [...toItems('S-05', generatingScreens), ...toItems('S-05-E', generationErrorScreens)],
  },
  { label: 'S-06 새로 생성한 이야기', items: toItems('S-06', resultScreens) },
  { label: 'S-07 저장한 이야기', items: toItems('S-07', savedDetailScreens) },
];
