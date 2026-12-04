import { AppHeader } from '@/components/common/app-header';
import { PanelLayout } from '@/components/common/panel-layout';
import type { Screen } from './screen';

interface ScreenViewProps {
  screen: Screen;
  onBack: () => void;
}

/**
 * 화면 상태(Screen) → 화면 렌더링. 화면별 본문은 마크업 단계마다 채운다.
 * 헤더 종류는 Figma 기준: S-01·02·03 로고 / S-05 제목 / S-06·07 뒤로가기 + 제목.
 */
export function ScreenView({ screen, onBack }: ScreenViewProps) {
  switch (screen.id) {
    case 'ENTRY':
    case 'HOME_CREATE':
    case 'HOME_SAVED':
      return (
        <PanelLayout header={<AppHeader variant="brand" />}>
          <NotImplemented screen={screen} />
        </PanelLayout>
      );
    case 'GENERATING':
      return (
        <PanelLayout header={<AppHeader variant="title" title="지난 이야기 만들기" />}>
          <NotImplemented screen={screen} />
        </PanelLayout>
      );
    case 'RESULT':
      return (
        <PanelLayout header={<AppHeader variant="back" title="지난 이야기" onBack={onBack} />}>
          <NotImplemented screen={screen} />
        </PanelLayout>
      );
    case 'SAVED_DETAIL':
      return (
        <PanelLayout header={<AppHeader variant="back" title="저장한 이야기" onBack={onBack} />}>
          <NotImplemented screen={screen} />
        </PanelLayout>
      );
  }
}

/** 아직 마크업하지 않은 화면. 개발 빌드에서만 안내를 표시한다. */
function NotImplemented({ screen }: { screen: Screen }) {
  if (!import.meta.env.DEV) return null;
  return <p className="p-4 text-caption text-tertiary">{screen.id} 본문은 아직 마크업 전입니다.</p>;
}
