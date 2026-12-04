import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SaveState } from './recap-states';

interface GeneratedActionsProps {
  save: SaveState;
  onSave: () => void;
  onViewSaved: () => void;
  onCopy: () => void;
}

/**
 * S-06 하단 고정 액션: 저장 상태별 첫 번째 버튼 + 복사하기.
 * 저장 성공 후에는 "보러 가기"(→ S-03)로 바뀌어 중복 저장할 수 없다.
 * 저장할 수 없어도 복사는 유지한다(S-06-D).
 */
export function GeneratedRecapActions({
  save,
  onSave,
  onViewSaved,
  onCopy,
}: GeneratedActionsProps) {
  return (
    <div className="flex gap-2">
      <SaveButton save={save} onSave={onSave} onViewSaved={onViewSaved} />
      <Button variant="secondary" className="flex-1" onClick={onCopy}>
        복사하기
      </Button>
    </div>
  );
}

function SaveButton({ save, onSave, onViewSaved }: Omit<GeneratedActionsProps, 'onCopy'>) {
  switch (save.status) {
    case 'IDLE':
      return (
        <Button className="flex-1" onClick={onSave}>
          저장하기
        </Button>
      );
    case 'SAVING':
      return (
        <Button className="flex-1" disabled aria-busy="true">
          <Loader2 aria-hidden="true" className="animate-spin" />
          저장 중
        </Button>
      );
    case 'SAVED':
      return (
        <Button className="flex-1" onClick={onViewSaved}>
          보러 가기
        </Button>
      );
    case 'FAILED':
      return (
        <Button className="flex-1" onClick={onSave}>
          저장 다시 시도
        </Button>
      );
    case 'UNAVAILABLE':
      return (
        <Button className="flex-1" disabled>
          저장할 수 없음
        </Button>
      );
  }
}

interface SavedActionsProps {
  onCopy: () => void;
  onDelete: () => void;
}

/** S-07 하단 고정 액션: 복사하기 · 삭제하기(M-02 확인) */
export function SavedRecapActions({ onCopy, onDelete }: SavedActionsProps) {
  return (
    <div className="flex gap-2">
      <Button variant="secondary" className="flex-1" onClick={onCopy}>
        복사하기
      </Button>
      <Button variant="destructive" className="flex-1" onClick={onDelete}>
        삭제하기
      </Button>
    </div>
  );
}
