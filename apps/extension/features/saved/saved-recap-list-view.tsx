import type { SavedRecap } from '@previously-on/shared';
import { BookmarkPlus, CloudOff } from 'lucide-react';
import { StatusView } from '@/components/common/status-view';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { SavedListState } from '@/features/recap/recap-states';
import { SavedRecapCard } from './saved-recap-card';

interface SavedRecapListViewProps {
  list: SavedListState;
  onOpenRecap: (recap: SavedRecap) => void;
  onCreate: () => void;
  onRetry: () => void;
}

/** S-03 탭 본문: 목록(A) · 빈 상태(B) · 조회 실패(C) · 불러오는 중(D) */
export function SavedRecapListView({
  list,
  onOpenRecap,
  onCreate,
  onRetry,
}: SavedRecapListViewProps) {
  switch (list.status) {
    case 'LOADING':
      return (
        <div className="flex flex-col gap-4">
          <p role="status" className="text-body-sm text-muted-foreground">
            저장한 이야기를 불러오고 있어요.
          </p>
          {[0, 1, 2].map((key) => (
            <div key={key} className="flex flex-col gap-2 rounded-lg bg-card p-3.5">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-2.5 w-50 max-w-full" />
              <Skeleton className="h-2.5 w-65 max-w-full" />
            </div>
          ))}
        </div>
      );
    case 'ERROR':
      return (
        <StatusView
          icon={CloudOff}
          title="저장한 이야기를 불러오지 못했어요."
          description="다시 시도해 주세요."
          action={
            <Button variant="secondary" onClick={onRetry}>
              다시 시도하기
            </Button>
          }
          className="px-4 py-0"
        />
      );
    case 'SUCCESS':
      if (list.recaps.length === 0) {
        return (
          <StatusView
            icon={BookmarkPlus}
            title="아직 간직한 이야기가 없어요."
            description={'마음에 드는 지난 이야기를 저장하고\n언제든 다시 만나보세요.'}
            action={
              <Button variant="secondary" onClick={onCreate}>
                지난 이야기 만들기
              </Button>
            }
            className="px-4 py-0"
          />
        );
      }
      return (
        <section className="flex flex-col gap-4">
          <h2 className="text-body-md-strong text-foreground">
            저장한 이야기 {list.recaps.length}개
          </h2>
          {/* 최근 저장순 정렬은 저장소 조회(Phase 05)에서 보장한다 */}
          <ul className="flex flex-col gap-4">
            {list.recaps.map((recap) => (
              <li key={recap.id}>
                <SavedRecapCard recap={recap} onOpen={() => onOpenRecap(recap)} />
              </li>
            ))}
          </ul>
        </section>
      );
  }
}
