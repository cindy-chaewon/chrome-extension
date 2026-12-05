import type { GeneratedRecap } from '@previously-on/shared';
import { showToast } from '@/lib/toast';
import { formatRecapText } from './format-recap-text';
import { RECAP_TOAST } from './recap-messages';

/** 복사하기 (F-42 · F-49): 클립보드에 평문으로 쓰고 결과를 Toast로 알린다. 자동 재시도 없음 */
export async function copyRecap(
  recap: GeneratedRecap,
  dateLabel: { kind: 'created' | 'saved'; at: string },
): Promise<void> {
  try {
    await navigator.clipboard.writeText(formatRecapText(recap, dateLabel));
    showToast(RECAP_TOAST.copied);
  } catch {
    showToast(RECAP_TOAST.copyFailed, 'error');
  }
}
