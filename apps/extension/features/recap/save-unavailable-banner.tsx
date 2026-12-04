import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { SAVE_UNAVAILABLE_NOTICE } from './recap-messages';
import type { SaveState } from './recap-states';

/** S-06-D: 헤더 아래 고정 안내. 본문 스크롤과 무관하게 보인다. */
export function SaveUnavailableBanner({
  reason,
}: {
  reason: Extract<SaveState, { status: 'UNAVAILABLE' }>['reason'];
}) {
  const notice = SAVE_UNAVAILABLE_NOTICE[reason];
  return (
    <div className="shrink-0 border-b border-border px-4 py-3">
      <Alert variant="warning">
        <AlertTitle>{notice.title}</AlertTitle>
        <AlertDescription>{notice.description}</AlertDescription>
      </Alert>
    </div>
  );
}
