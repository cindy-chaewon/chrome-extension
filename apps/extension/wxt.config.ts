import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

/**
 * WXT는 이 파일을 먼저 평가한 뒤 `.env`, `.env.[mode]` 등을 process.env에 로드한다.
 * 따라서 환경변수는 최상위가 아니라 hook 안에서 읽어야 한다.
 */
function getApiHostPermission(): string {
  const raw = process.env.WXT_PUBLIC_API_BASE_URL;
  if (!raw) {
    throw new Error(
      'WXT_PUBLIC_API_BASE_URL이 설정되지 않았습니다. apps/extension/.env.example을 .env로 복사하세요.',
    );
  }
  // API 서버 권한은 origin 하나로만 제한한다.
  return `${new URL(raw).origin}/*`;
}

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // 전역 auto-import 대신 명시적인 import를 사용한다.
  imports: false,
  manifest: () => ({
    name: 'PREVIOUSLY ON',
    description: '내가 만들어 온 이야기를 다시 만나다.',
    // chrome.sidePanel.setPanelBehavior 지원 버전 (Chrome 116+)
    minimum_chrome_version: '116',
    // 툴바 아이콘을 표시하고 클릭 시 Side Panel을 열기 위해 action 키가 필요하다.
    action: {
      default_title: 'PREVIOUSLY ON 열기',
    },
    // storage: 저장한 이야기 (chrome.storage.local, DECISIONS D-11 · D-29). unlimitedStorage는 넣지 않는다.
    permissions: ['sidePanel', 'storage'],
    // 제타 페이지와 채팅 iframe (2026-12-05 콘솔 확인). 제타 탭의 URL 읽기와 Content Script 통신에 쓴다.
    // tabs 권한은 넣지 않는다: 다른 사이트의 탭 URL은 보이지 않고, 보이지 않으면 '제타가 아님'으로 본다.
    // API 서버 origin은 아래 build:manifestGenerated hook에서 추가한다.
    host_permissions: ['https://zeta-ai.io/*', 'https://frame.pingpong.ai/*'],
  }),
  hooks: {
    // manifest 함수는 `wxt prepare`(pnpm install의 postinstall)에서도 평가되지만 이 hook은
    // 실제 Manifest를 만드는 dev/build/zip에서만 호출된다. 그래서 .env가 없어도 설치는 성공하고,
    // 빌드할 때만 누락을 오류로 알린다.
    // 덮어쓰지 않고 추가한다: dev 빌드에서 WXT가 넣는 dev 서버 권한(http://localhost/*)을 유지해야
    // Side Panel이 dev 서버(localhost:3100)의 스크립트를 불러올 수 있다.
    'build:manifestGenerated': (_wxt, manifest) => {
      const permissions = new Set(manifest.host_permissions ?? []);
      permissions.add(getApiHostPermission());
      manifest.host_permissions = [...permissions];
    },
  },
  zip: {
    // 제출용 ZIP 파일명: .output/previously-on-<version>-chrome.zip
    artifactTemplate: 'previously-on-{{version}}-{{browser}}.zip',
  },
  dev: {
    server: {
      // WXT 개발 서버 기본 포트(3000~)는 NestJS(3000)와 겹친다. 고정 포트를 사용하고,
      // 이미 사용 중이면 다른 포트로 넘어가지 않고 바로 실패시켜 원인을 드러낸다.
      port: 3100,
      strictPort: true,
    },
  },
  webExt: {
    // 개발 전용 Chrome 프로필 (WXT 공식 Persist Data 방식).
    // 개인 프로필과 분리되고 dev 서버를 재시작해도 로그인 상태와 chrome.storage가 유지된다.
    // apps/extension 기준 상대 경로이며 .wxt/는 Git에서 제외된다. `wxt clean` 실행 시 함께 삭제된다.
    chromiumArgs: ['--user-data-dir=./.wxt/chrome-data'],
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
