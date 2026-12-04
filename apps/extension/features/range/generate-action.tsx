import { Button } from '@/components/ui/button';

/** S-02 하단 고정: 지난 이야기 만들기 + Google Gemini 전달 안내(F-16, Figma 문구 그대로) */
export function GenerateAction({
  disabled,
  onGenerate,
}: {
  disabled: boolean;
  onGenerate: () => void;
}) {
  return (
    <>
      <Button className="w-full" disabled={disabled} onClick={onGenerate}>
        지난 이야기 만들기
      </Button>
      <p className="text-center text-caption text-tertiary">
        선택한 대화는 지난 이야기 생성을 위해 Google Gemini로 전달돼요.
      </p>
    </>
  );
}
