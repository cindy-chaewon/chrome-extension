import { useRef } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  /** `\n`으로 줄을 나눈다 */
  description: string;
  confirmLabel: string;
  /** 취소 버튼·ESC·바깥 클릭. 모두 "취소"로 처리한다(Figma M-03 노트). */
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * 되돌릴 수 없는 동작 전 확인 모달 (M-02 삭제 확인 · M-03 미저장 결과 확인).
 * 처음 열리면 취소 버튼에 포커스가 간다(Radix AlertDialog 기본). 확인 버튼은 위험 액션 스타일.
 * 확인 버튼은 Radix Action(자동 닫힘)이 아닌 일반 버튼이라, 확인 후 onCancel이 함께 불리지 않는다.
 * Trigger 없이 화면 상태로 여닫기 때문에, 닫힐 때 포커스를 열기 전 요소(예: 삭제하기 버튼)로 직접 돌려준다.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const returnFocusRef = useRef<HTMLElement | null>(null);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      {/* AlertDialog는 기본적으로 바깥 클릭으로 닫히지 않아 직접 취소로 처리한다 */}
      <AlertDialogContent
        onOverlayClick={onCancel}
        onOpenAutoFocus={() => {
          returnFocusRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef.current;
          // 화면이 바뀌어 원래 요소가 사라졌으면(삭제 후 S-03 등) 기본 동작에 맡긴다.
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>취소</AlertDialogCancel>
          <Button variant="destructive" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
