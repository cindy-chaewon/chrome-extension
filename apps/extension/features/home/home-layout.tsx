import type { ReactNode } from 'react';
import { AppHeader } from '@/components/common/app-header';
import { PanelLayout } from '@/components/common/panel-layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { type RoomContext, UNKNOWN_PLOT_TITLE } from '@/features/room/room-context';

export type HomeTab = 'CREATE' | 'SAVED';

interface HomeLayoutProps {
  room: Extract<RoomContext, { status: 'READY' }>;
  activeTab: HomeTab;
  /** 저장한 이야기 개수. 1개 이상일 때만 탭에 숫자를 붙인다(Figma S-02-A·S-03-A/B). */
  savedCount: number | null;
  onTabChange: (tab: HomeTab) => void;
  /** 활성 탭의 본문 */
  children: ReactNode;
  /** 하단 고정 액션 (S-02 만들기 버튼) */
  footer?: ReactNode;
}

/**
 * S-02·S-03 공통 메인 화면: 로고 헤더 → (스크롤) 현재 플롯 카드 · 탭 · 탭 본문 → 하단 액션.
 * 탭은 화면 전환(S-02 ↔ S-03)이다. 활성 탭 본문만 렌더링한다.
 */
export function HomeLayout({
  room,
  activeTab,
  savedCount,
  onTabChange,
  children,
  footer,
}: HomeLayoutProps) {
  const savedLabel = savedCount ? `저장한 이야기 ${savedCount}` : '저장한 이야기';

  return (
    <PanelLayout
      header={<AppHeader variant="brand" />}
      footer={footer}
      bodyClassName="gap-4 px-4 py-5"
    >
      <CurrentPlotCard plotTitle={room.plotTitle} />
      <Tabs
        value={activeTab}
        onValueChange={(value) => onTabChange(value as HomeTab)}
        className="flex-1 gap-4"
      >
        <TabsList>
          <TabsTrigger value="CREATE">만들기</TabsTrigger>
          <TabsTrigger value="SAVED">{savedLabel}</TabsTrigger>
        </TabsList>
        <TabsContent value={activeTab}>{children}</TabsContent>
      </Tabs>
    </PanelLayout>
  );
}

/** 현재 플레이 중인 플롯 (F-09). 제목을 가져오지 못하면 '현재 채팅방' */
function CurrentPlotCard({ plotTitle }: { plotTitle: string | null }) {
  return (
    <section
      aria-label="현재 플레이 중인 플롯"
      className="flex shrink-0 flex-col gap-1 rounded-lg border border-border bg-card px-4 py-3"
    >
      <p className="text-caption text-tertiary">현재 플레이 중인 플롯</p>
      <p className="text-title-sm break-words text-foreground">{plotTitle ?? UNKNOWN_PLOT_TITLE}</p>
    </section>
  );
}
