import { Toaster as Sonner, type ToasterProps } from 'sonner';

/**
 * 하단 액션바(높이 약 69px) 위에 뜨도록 띄우는 간격. Figma S-06-B 토스트는 액션바 위 약 13px.
 * Side Panel은 600px보다 좁아 sonner의 mobileOffset이 적용되므로 둘 다 지정한다.
 */
const TOAST_OFFSET = { bottom: 82, left: 16, right: 16 };

/** 토스트 표시 시간 (사용자 확정: 3초 뒤 사라짐) */
const TOAST_DURATION_MS = 3000;

/**
 * shadcn Sonner를 프로젝트에 맞게 보정했다: 다크 단일 테마(next-themes 제거), 하단 가운데.
 * 토스트 모양은 lib/toast.tsx의 showToast가 Figma 스타일로 그린다.
 */
const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="dark"
    position="bottom-center"
    offset={TOAST_OFFSET}
    mobileOffset={TOAST_OFFSET}
    duration={TOAST_DURATION_MS}
    className="toaster group"
    {...props}
  />
);

export { Toaster };
