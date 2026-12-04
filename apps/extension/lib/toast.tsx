import { Check } from 'lucide-react';
import { toast } from 'sonner';

/**
 * Figma 토스트 (S-06-B): 내용 너비, 가운데, popover 배경 + input 테두리, body/sm.
 * sonner 기본 토스트는 너비가 고정(356px)이라 Side Panel(약 360px)에 맞지 않아 custom으로 그린다.
 * 몇 초 뒤 자동으로 사라진다(sonner 기본 4초).
 */
export function showToast(message: string) {
  toast.custom(() => (
    <div className="mx-auto flex w-fit max-w-full items-center gap-1.5 rounded-md border border-input bg-popover px-3.5 py-2.5 text-body-sm text-foreground shadow-lg">
      <Check aria-hidden="true" className="size-4 shrink-0" />
      <span>{message}</span>
    </div>
  ));
}
