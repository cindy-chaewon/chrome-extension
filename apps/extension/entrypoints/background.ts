import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground(() => {
  // 툴바의 Extension 아이콘을 클릭하면 Side Panel이 열리도록 설정한다.
  browser.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => console.error('[background] setPanelBehavior failed', error));
});
