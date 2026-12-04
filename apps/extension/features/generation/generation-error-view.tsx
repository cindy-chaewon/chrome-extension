import { TriangleAlert } from 'lucide-react';
import { StatusView } from '@/components/common/status-view';
import { Button } from '@/components/ui/button';
import {
  RECAP_ERROR_ACTIONS,
  type RecapError,
  type RecapErrorAction,
} from '@/features/recap/recap-error';
import { GENERATION_ERROR_ACTION_LABELS, GENERATION_ERROR_COPY } from './generation-messages';

/** S-05-E 오류 본문 (Figma StatusView + TriangleAlert). 오류마다 제목·설명만 바뀐다. */
export function GenerationErrorView({ error }: { error: RecapError }) {
  const copy = GENERATION_ERROR_COPY[error.code];
  return (
    <StatusView
      icon={TriangleAlert}
      title={copy.title}
      description={copy.description}
      className="px-6"
    />
  );
}

/**
 * 오류 코드에 맞는 액션만 하단에 둔다(기능명세서 오류 유형별 처리). 첫 액션이 주 버튼이다.
 * 채팅방 변경은 실제로 이 화면 대신 Toast로 끝나지만, 혹시 보이면 갇히지 않게 돌아가기를 둔다.
 */
export function GenerationErrorActions({
  error,
  onAction,
}: {
  error: RecapError;
  onAction: (action: RecapErrorAction) => void;
}) {
  const actions = RECAP_ERROR_ACTIONS[error.code];
  const visible: readonly RecapErrorAction[] = actions.length > 0 ? actions : ['GO_BACK'];
  return visible.map((action, index) => (
    <Button
      key={action}
      variant={index === 0 ? 'default' : 'secondary'}
      onClick={() => onAction(action)}
    >
      {GENERATION_ERROR_ACTION_LABELS[action]}
    </Button>
  ));
}
