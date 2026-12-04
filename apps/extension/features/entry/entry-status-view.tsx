import { Globe, MessagesSquare, SearchX } from 'lucide-react';
import { StatusView } from '@/components/common/status-view';
import { StoryWeaveLoader } from '@/components/common/story-weave-loader';
import { Button } from '@/components/ui/button';
import type { RoomContext } from '@/features/room/room-context';

/** 제타 웹사이트 (기술 문서 PoC 관찰: zeta-ai.io/ko) */
export const ZETA_URL = 'https://zeta-ai.io/ko';

type EntryRoomContext = Exclude<RoomContext, { status: 'READY' }>;

interface EntryStatusViewProps {
  room: EntryRoomContext;
  /** S-01-D 다시 시도하기 → 현재 채팅방 재인식 */
  onRetry: () => void;
}

/** S-01 서비스 진입: 채팅방 인식 상태별 안내 (Figma S-01-A~D) */
export function EntryStatusView({ room, onRetry }: EntryStatusViewProps) {
  switch (room.status) {
    case 'NOT_ZETA':
      return (
        <StatusView
          icon={Globe}
          title="제타에서 지난 이야기를 만나보세요."
          description={
            '함께 만들어 온 이야기를 다시 감상할 수 있어요.\n제타 채팅방에서 시작해 보세요.'
          }
          action={
            <Button asChild>
              <a href={ZETA_URL} target="_blank" rel="noopener noreferrer">
                제타로 이동하기
              </a>
            </Button>
          }
        />
      );
    case 'NOT_IN_ROOM':
      return (
        <StatusView
          icon={MessagesSquare}
          title="어떤 이야기를 만나볼까요?"
          description={'다시 만나고 싶은 이야기가 담긴\n채팅방에 들어가 주세요.'}
        />
      );
    case 'DETECTING':
      return (
        <StatusView
          illustration={<StoryWeaveLoader width={120} />}
          title="현재 플롯을 확인하고 있어요."
          live
        />
      );
    case 'FAILED':
      return (
        <StatusView
          icon={SearchX}
          title="플롯을 찾지 못했어요."
          description={'플롯의 채팅방이 열려 있는지 확인하고\n다시 시도해 주세요.'}
          action={<Button onClick={onRetry}>다시 시도하기</Button>}
        />
      );
  }
}
