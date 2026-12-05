# DECISIONS

PREVIOUSLY ON의 기술 의사결정 기록. 각 항목에 결정 주체를 표시한다.

- **[사용자 확정]**: Phase 01 요구사항에서 사용자가 확정한 결정
- **[Claude 제안]**: 구현 과정에서 Claude Code가 제안·적용한 결정 (사용자 검토 대상)

검증 상태는 **성공 / 실패 / 미검증**으로 표기한다. 성능 수치는 측정하지 않았으므로 적지 않는다.

---

## D-01. Turborepo + pnpm Workspace 모노레포 [사용자 확정]

- **Context**: Extension, Server, Shared 세 패키지가 타입과 Schema를 공유하고, 빌드 순서 의존성이 있다.
- **Decision**: pnpm workspace(`apps/*`, `packages/*`) + Turborepo. 내부 의존성은 `workspace:*`, lockfile은 루트 하나.
- **Reason**: pnpm은 엄격한 의존성 격리와 workspace 링크를 제공한다. Turbo는 `dependsOn: ["^build"]`로 Shared 선행 빌드를 보장하고 로컬 캐시를 쓴다.
- **Trade-off**: 도구 계층이 하나 늘어난다. Turbo는 기본적으로 task 환경변수를 필터링하므로 env 설정을 따로 관리해야 한다.
- **세부 [Claude 제안]**: `remoteCache.enabled: false`로 원격 캐시를 명시적으로 껐다. Extension build는 `.env*`를 inputs에, `WXT_PUBLIC_*`를 env에 넣어 API 주소가 바뀌면 캐시 키도 바뀌게 했다. Server dev는 `HOST/PORT/GEMINI_API_KEY`를 `passThroughEnv`로 넘긴다 (해시에는 포함되지 않음).
- **Verification**: 성공. `pnpm install --frozen-lockfile`, Shared 선행 빌드, `.env.production`과 셸 변수 변경 시 cache miss, 원복 시 cache hit 복원을 확인했다.

## D-02. 런타임·도구 버전 [Claude 제안]

| 항목       | 버전                      | 이유                                                                                                                                            |
| ---------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js    | 24.9.0 (로컬 설치본)      | WXT `>=22`, Vite 8 `>=22.12` 충족. 시스템 전역 변경을 피하려고 설치본 사용. `.nvmrc`는 `24`                                                     |
| pnpm       | 9.4.0 (로컬 설치본)       | 최신은 12.x지만 전역 업그레이드는 시스템 설정 변경이라 보류. `packageManager: pnpm@9.4.0`                                                       |
| TypeScript | **6.0.3** (7.0.2 대신)    | NestJS CLI 12가 `typescript ~6.0.2`에 고정. TS 7은 Go 기반 새 컴파일러라 데코레이터 메타데이터 호환을 검증하지 않음. 저장소 전체를 6.0으로 통일 |
| Biome      | 2.6.10 (정확한 버전 고정) | nursery 규칙(Tailwind 정렬, TanStack)을 쓰므로 minor 업데이트로 동작이 바뀌지 않게 고정                                                         |

- **Trade-off**: Node 24.9.0은 24.x가 LTS로 전환되기 전 버전이다. Node 24 LTS 최신 버전 사용을 권장한다(README).
- **Verification**: 성공 (모든 install, typecheck, test, build 통과).

## D-03. WXT [사용자 확정]

- **Context**: Chrome MV3 Extension을 React + Vite로 개발한다.
- **Decision**: WXT 0.21.5 + `@wxt-dev/module-react`. 파일 기반 entrypoint(`entrypoints/sidepanel/`, `entrypoints/background.ts`).
- **Reason**: Manifest 자동 생성, dev 모드 HMR과 브라우저 자동 실행, zip 명령을 공식 지원한다.
- **세부 [Claude 제안]**
  - `imports: false`: WXT 전역 auto-import를 끄고 명시적으로 import한다. 출처가 코드에 드러나고 Biome과 처음 보는 개발자가 이해하기 쉽다.
  - WXT dev 서버 포트를 **3100 + strictPort**로 고정했다. 기본값(3000~)이 NestJS 3000과 겹쳐 동시 실행 시 충돌한다(실제 확인).
  - ZIP 파일명: `previously-on-{{version}}-{{browser}}.zip`. 기본값은 스코프 패키지명 때문에 `previously-onextension-…`이 된다.
  - init 템플릿의 Popup, Content Script, 데모 에셋, 중첩 `.git`은 생성 직후 확인하고 정리했다.
- **Verification**: 성공 (dev 서버, Chrome 자동 실행, 프로덕션 빌드, zip). Toolbar 클릭으로 Side Panel이 열리는 것도 실제 Chrome에서 사용자가 확인했다.

## D-04. Chrome Side Panel [사용자 확정]

- **Decision**: UI는 Side Panel에서 실행한다. Background에서 `sidePanel.setPanelBehavior({ openPanelOnActionClick: true })`를 설정하고, Manifest에 `action`과 `minimum_chrome_version: "116"`을 둔다.
- **Reason**: 제타 채팅 화면을 가리지 않고 나란히 감상하고 플레이로 돌아갈 수 있다. setPanelBehavior는 Chrome 116+에서 지원된다.
- **Verification**: headless Chrome 158에서 `getPanelBehavior()` → `{openPanelOnActionClick: true}` 성공. 실제 툴바 클릭도 사용자가 확인했다(성공).

## D-05. 최소 Extension 권한 [사용자 확정 + Claude 제안]

- **Decision**: 프로덕션 Manifest 권한은 `sidePanel`, host_permissions는 `WXT_PUBLIC_API_BASE_URL`의 origin 하나(`http://127.0.0.1:3000/*`)뿐이다. storage와 제타 권한은 기능 구현 시 추가한다.
- **[Claude 제안]** host_permissions는 `build:manifestGenerated` hook에서 API 주소로부터 생성한다. manifest 함수는 `wxt prepare`(postinstall)에서도 평가되어, `.env`가 없는 새 clone에서 `pnpm install`이 실패했기 때문이다. hook은 실제 Manifest 생성(dev, build, zip) 때만 호출된다. hook은 기존 값을 덮어쓰지 않고 **추가**한다(덮어쓰면 WXT의 dev 서버 권한이 사라져 dev 모드가 깨진다).
- **Trade-off**: dev 빌드에는 WXT가 리로드용으로 `tabs`, `scripting`, `http://localhost/*`를 자동 추가한다. 프로덕션 빌드에는 들어가지 않는다(확인).
- **Verification**: 성공. 빌드된 manifest를 확인했다. headless Chrome에서 권한이 있는 `:3000`은 연결되고, 권한이 없는 `:3101`은 CORS로 차단되었다.

## D-06. 서버 통신: host_permissions 사용, CORS 미적용 [Claude 제안]

- **Context**: Side Panel(`chrome-extension://<id>`)에서 로컬 NestJS로 요청한다.
- **Decision**: 서버에서 CORS를 켜지 않는다. Extension 페이지는 host_permissions에 있는 origin에 CORS 헤더 없이 요청할 수 있다.
- **Reason**: 불필요하게 모든 Origin을 허용하지 않는다. 개발 중 Extension ID는 고정되지 않아 Origin 기반 CORS는 유지가 어렵다. CORS는 브라우저가 응답 읽기를 제한하는 장치일 뿐, 인증이나 접근 제어가 아니다.
- **Trade-off**: 일반 웹페이지에서는 이 서버의 응답을 읽을 수 없다(의도된 동작). 서버 접근 보호(인증, Rate Limit)는 배포 전에 별도로 필요하다.
- **Verification**: 성공. e2e 테스트에서 ACAO 헤더가 없음을 확인했고, headless Chrome에서 실제 요청이 성공하고 권한 밖 요청이 차단되는 것을 확인했다.

## D-07. 개발 전용 Chrome 프로필 [사용자 확정 + Claude 제안]

- **Decision**: `wxt.config.ts`의 `webExt.chromiumArgs: ['--user-data-dir=./.wxt/chrome-data']` (WXT 공식 Persist Data 방식).
- **Reason**: 개인 프로필과 분리되고, dev를 재시작해도 제타 로그인과 chrome.storage가 유지된다. 상대 경로라 개인 절대 경로가 없고, `.wxt/`는 Git에서 제외된다. 공통 설정(wxt.config.ts)에 두어 새 개발자도 자동으로 적용된다.
- **Trade-off**: `wxt clean`이나 `.wxt` 삭제 시 프로필도 지워진다. web-ext가 임시 `--user-data-dir`를 먼저 넘기지만, 뒤에 오는 이 값이 실제로 적용된다(렌더러 프로세스 인자와 `Default/` 생성으로 확인).
- **Verification**: 프로필 디렉터리 생성과 적용은 성공. 재시작 후 로그인 유지는 미검증(사용자 확인 필요).

## D-08. Tailwind CSS v4 + shadcn/ui, 별도 디자인 시스템 패키지 없음 [사용자 확정]

- **Decision**: `@tailwindcss/vite` 플러그인을 WXT의 `vite` 옵션에 추가한다(React 모듈 설정은 그대로). `styles/globals.css`에 CSS Variables와 Semantic Token을 두고 Side Panel `main.tsx`에서만 import한다.
- **Reason**: 빠른 UI 반복과 접근성 있는 기본 컴포넌트를 얻을 수 있다. 앱이 Extension 하나라 공통 UI나 테마 패키지는 과도하다.
- **세부 [Claude 제안]**
  - shadcn CLI는 WXT를 프레임워크로 인식하지 않으므로 **수동 설치 방식**을 썼다: components.json(`style: radix-nova`, `rsc: false`) + `shadcn add button`.
  - WXT가 생성한 tsconfig `paths`가 `.wxt/` 기준 상대 경로여서 shadcn이 파일을 패키지 밖(`apps/components`)에 만들었다. `apps/extension/tsconfig.json`에 `"@/*": ["./*"]`를 명시해 해결했다.
  - shadcn 4.24의 radix-nova Button은 `cn` npm 패키지(clsx + tailwind-merge 대체)를 import한다. 확정 스택에 맞춰 `@/lib/utils`의 `cn`으로 바꾸고 `cn` 패키지를 제거했다. CLI가 설치하지 않은 `radix-ui`와 `class-variance-authority`는 직접 설치했다.
  - Lucide React와 Sonner는 아직 사용처가 없어 설치하지 않았다(필요할 때 추가).
- **Trade-off**: shadcn 컴포넌트를 추가할 때마다 위의 import와 의존성 보정 여부를 확인해야 한다.
- **Verification**: 성공. 프로덕션 CSS에서 토큰과 유틸리티 생성을 확인했다. headless Chrome에서 body 배경, muted 색, Button outline variant(32px, radius 10px, border token) 계산값을 확인했다.

## D-09. Biome (ESLint + Prettier 대체) [사용자 확정]

- **Decision**: 루트 `biome.json` 하나로 Lint, Format, Import 정렬을 관리하고 루트에서 통합 실행한다. Space 2, single quote, JSX double quote, semicolon, trailing comma all, lineWidth 100.
- **Reason**: 단일 도구로 설정이 간단하고 실행이 빠르다. 반복 검증에 유리하다.
- **세부 [Claude 제안]**
  - 2.6에서 deprecated된 `recommended: true` 대신 `preset: "recommended"`를 쓴다.
  - **Server override**: `style.useImportType: off`. 이 규칙이 DI 클래스 import(`HealthService`)를 "타입 전용"으로 판단하고 **Safe fix**로 `import type` 변환을 제안한다. 적용하면 데코레이터 메타데이터가 사라져 DI가 깨진다. 실제로 적용해 보니 DI 테스트 3개가 실패하고 원복하면 통과했다.
  - **Server override**: `javascript.parser.unsafeParameterDecoratorsEnabled: true`. 이 옵션이 없으면 `@Param()`, `@Body()` 같은 파라미터 데코레이터가 파싱 오류가 난다(실제 확인).
  - **Extension override**: React domain recommended, `useHookAtTopLevel` / `useExhaustiveDependencies` error.
  - **Tailwind**: `nursery/useTailwindSortedClasses`를 켜고 `tailwind.stylesheet/mergeFunctions/variantFunctions`로 `cn`, `cva` 내부까지 검사한다. 이 규칙의 fix는 기본이 unsafe인데, class 순서는 CSS 적용 결과에 영향이 없어 이 규칙만 `fix: "safe"`로 재분류했다. 전역 `--unsafe`는 쓰지 않는다.
  - **TanStack Query**: Biome 2.6의 TanStack 규칙은 모두 **nursery(실험적)**이다. domain을 recommended로 켜도 활성화되지 않으므로 `noTanstackQueryRestDestructuring`, `noTanstackQueryVoidQueryFn`, `useTanstackQueryExhaustiveDependencies`, `useTanstackQueryStableQueryClient`를 명시적으로 켰다. 공식 ESLint 플러그인과 동등하다고 가정하지 않는다.
- **Trade-off**: nursery 규칙은 버전에 따라 바뀔 수 있다(그래서 버전 고정). WXT의 필수 의존성 `web-ext → addons-linter`가 eslint를 전이 설치하지만 프로젝트 Lint에는 쓰지 않는다.
- **Verification**: 성공 (`pnpm lint`, `format:check`, `check`, `validate`).

## D-10. TanStack Query의 역할 [사용자 확정]

- **Decision**: Side Panel 루트에 `QueryClientProvider`를 둔다. 기본값: 쿼리 `refetchOnWindowFocus: false`, `retry: false`, 뮤테이션 `retry: 0`.
- **Reason**: 서버 상태(health, 이후 Gemini 생성 Mutation)를 관리한다. Side Panel은 포커스가 자주 바뀌고, AI 생성은 자동 재시도하면 비용이 발생한다.
- **Trade-off**: 재시도가 필요한 요청은 기능별로 명시해야 한다.
- **Note**: chrome.storage.local 데이터는 서버 데이터와 다르게 취급한다(`repositories/`). 접근 방식은 해당 Phase에서 결정한다.
- **Verification**: 성공. 서버 연결 확인 버튼(`enabled: false` + `refetch`)이 성공과 실패를 모두 표시한다(headless).

## D-11. Chrome Storage Local [사용자 확정]

- **Decision**: 저장한 이야기는 chrome.storage.local에 둔다(서버 DB와 IndexedDB 없음).
- **Reason**: 로그인과 서버 저장소 없이 기기 안에서만 보관하고, Extension 수명주기와 함께 관리할 수 있다.
- **Status**: Phase 05에서 구현했다(`storage` 권한 추가, 저장 키·동작은 D-29). 기록 보호 조건은 과제 범위에서 두지 않는다(D-22).

## D-12. NestJS의 책임 범위 [사용자 확정 + Claude 제안]

- **Decision**: NestJS 12, CLI 기본값인 **ESM + Vitest** 템플릿. 이번 Phase는 `GET /health`(HealthModule → Controller → Service DI)만 구현했다. DB, 인증, Swagger, Docker는 없다.
- **[Claude 제안]**
  - ESM 템플릿을 선택했다. Nest 12 패키지가 ESM이고, Shared도 ESM 하나만 빌드하면 되어 CJS/ESM 이중 빌드가 필요 없다.
  - 템플릿의 oxlint, Prettier(Biome과 중복), `@nestjs/mau`, `deploy` 스크립트(특정 배포 플랫폼 종속), `AGENTS.md`, `README.md`는 제거했다. 필요한 내용은 CLAUDE.md로 옮겼다.
  - tsconfig의 `incremental`을 제거했다. `nest build`의 `deleteOutDir`과 tsbuildinfo가 함께 쓰이면 dist가 비는 문제를 피하기 위해서다.
  - 환경변수: `@nestjs/config`를 추가하지 않고 Node 내장 `process.loadEnvFile` + Zod로 `HOST`/`PORT`를 검증한다. `src/config/env.ts`와 `dist/config/env.js` 모두 `apps/server/.env`를 가리키므로 dev와 prod 경로가 같다. 이미 설정된 프로세스 환경변수(배포 플랫폼)가 우선한다. Gemini 연동 시 `GEMINI_API_KEY`를 Schema와 DI provider로 추가할 예정이다.
  - dev 스크립트: `nest start --watch --exec "node --watch"`. Nest watch만 쓰면 Shared의 **타입은 그대로이고 런타임 JS만 바뀐 경우** 재시작되지 않았다(실제 확인). Node `--watch`가 import된 Shared dist 변경을 감지한다. 서버 소스 변경 시 두 번 재시작될 수 있지만 반복 테스트에서 포트 충돌은 없었다.
- **Verification**: 성공 (단위 테스트와 e2e 테스트, dev와 prod 실행, `127.0.0.1` 바인딩, LAN IP 접근 불가 확인).

## D-13. Shared 패키지 [사용자 확정 + Claude 제안]

- **Decision**: `@previously-on/shared`를 ESM으로 `tsc` 빌드한다(`dist/*.js` + `.d.ts`). `exports`는 `types`와 `default` 하나씩이다. Zod Schema에서 `z.infer`로 타입을 얻는다.
- **Reason**: Vite(Extension)와 Node ESM(Server) 모두 같은 산출물을 그대로 import할 수 있어 별도 번들러가 필요 없다.
- **Trade-off**: 소스를 바꾼 뒤에는 빌드가 필요하다(dev에서는 `tsc --watch`가 자동 처리).
- **Verification**: 성공. Server 런타임(`HealthResponseSchema.parse`)과 Extension 번들(`safeParse`) 모두에서 런타임 코드를 사용한다. dev 중 Shared 변경이 Server에 반영된다. Extension HMR 반영은 미검증.

## D-14. 로컬 실행 우선 + 배포 확장성 [사용자 확정]

- **Decision**: 지금은 `Extension → 127.0.0.1:3000 NestJS → Gemini`로 동작한다. 배포 시 바뀌는 것은 다음 세 가지다.
  1. Extension: `apps/extension/.env.production`(또는 빌드 셸 변수)의 `WXT_PUBLIC_API_BASE_URL=https://…`. host_permissions가 자동으로 그 origin으로 바뀐다(확인).
  2. Server: 플랫폼 환경변수 `HOST=0.0.0.0`, `PORT=<플랫폼 값>`, `GEMINI_API_KEY`.
  3. 실행: `pnpm build:server` → `pnpm start:server` (Extension 빌드 없이 서버만 빌드되는 것을 확인).
- **Trade-off**: 공개 서버의 보안(인증, Rate Limit, 비용 제한)은 아직 구현되지 않았다. 배포 전 보안 요건은 CLAUDE.md Project Overview를 참고한다.
- **Verification**: URL 변경 → manifest 반영은 성공. 실제 클라우드 배포는 범위 밖이다(미수행).

## D-15. 커밋 규칙과 Git hook [사용자 확정 + Claude 제안]

- **Context**: Biome 오류가 있는 코드나 형식이 맞지 않는 메시지가 커밋되지 않게 하고, Claude Code도 같은 규칙으로 커밋하게 한다.
- **Decision**
  - Git hook 관리는 **husky 9**를 쓴다(사용자 확정). `prepare: "husky"`로 설치 시 `core.hooksPath=.husky/_`가 자동 설정된다.
  - `pre-commit`: `biome check --staged --no-errors-on-unmatched --files-ignore-unknown=true`. lint-staged는 쓰지 않는다(Biome이 staged 검사를 직접 지원).
  - `commit-msg`: Conventional Commits 형식을 POSIX sh 정규식으로 검사한다. commitlint는 쓰지 않는다(패키지 2개 추가 대비, type과 형식 검사만 필요).
  - type에 표준 외 **`design`**(UI·스타일 변경)을 추가했다(사용자 확정). 표준 `style`은 코드 포맷 변경 전용으로 남긴다. subject는 한국어로 쓴다.
  - Claude Code용 `commit` 스킬: diff를 분석해 메시지를 만들고, **사용자 확인 후 커밋**한다(사용자 확정). `--no-verify` 금지.
  - typecheck와 test는 매 커밋마다 돌리기에 느려 hook에 넣지 않았다. 스킬에서 코드 변경 커밋 전에 `pnpm validate`를 실행하도록 안내한다.
- **Reason**: hook은 사람과 Claude 모두에게 강제되고, 스킬은 Claude의 판단 기준을 제공한다. husky는 Git 저장소가 아닌 환경(배포 빌드 등)에서 설치가 실패하지 않고 `HUSKY=0`으로 끌 수 있으며, 리뷰어에게 익숙하다.
- **Trade-off**: `--staged`는 스테이징된 파일의 **작업 트리 내용**을 검사하므로, 일부만 스테이징한 파일은 아직 스테이징하지 않은 부분까지 검사된다. hook은 `git commit --no-verify`로 우회할 수 있으므로 최종 보증은 CI(추후)가 맡는다.
- **Verification**: 성공. commit-msg는 16개 경우(허용 8, 거부 6, 주석 줄과 본문 포함 2) 모두 기대한 결과가 나왔다. pre-commit은 임시 index(`GIT_INDEX_FILE`)로 검증했다: 스테이징 없음과 정상 파일은 exit 0, 오류 파일(unused, any, 포맷)은 exit 1. 실제 커밋은 만들지 않았다.

## D-16. 최종 제품 명세 반영과 개발 순서 변경 [사용자 확정]

- **Context**: 기능명세서 v3.0(MVP Final), Screen Flow, Figma 최종 디자인이 확정되었다. 기존 문서는 동의 모달, 수동 스크롤 기본, 기능 우선 개발 순서를 전제로 했다.
- **Decision**
  - 문서 기준: 제품 기능·동작은 기능명세서, 시각·레이아웃·화면 상태·인터랙션은 Figma, 지속 규칙은 CLAUDE.md, 스택·구현 현황·실행 방법은 실제 저장소. 기능명세서와 Figma가 충돌하면 임의로 정하지 않고 보고한다.
  - 첫 대조에서 나온 불일치는 사용자가 **Figma를 기준**으로 확정했고, 기능명세서를 Figma에 맞게 고쳤다.
  - 별도 AI 전송 동의 모달·체크박스를 두지 않고 생성 버튼 아래에서 Google Gemini 전달 사실을 안내한다(Figma 문구 채택). 실제 이용 환경의 동의·데이터 처리 요건이 충족되지 않으면 실제 대화를 외부 AI에 보내지 않는다.
  - 자동 스크롤 수집을 기본 구현 목표로 한다. 기술 안정성과 이용정책상 허용 여부는 Phase 03에서 검증한다. → D-24에서 과제 범위는 구현·활성화로 변경.
  - 다크 테마 기본, 테마 전환 없음. UI는 Phase 02에서 Mock Data로 먼저 마크업한다.
  - 개발 순서: 01 Initialization → 02 UI Markup & Component → 03 Zeta Integration & Collection → 04 Gemini & Server Integration → 05 Feature Integration → 06 QA & UI Refinement → 07 Submission. 서버 배포는 핵심 기능 이후 필요 시 별도로 한다.
  - ~~저장·조회 기능은 안전한 로컬 기록 보호 정책이 검증되기 전에는 실제 사용자에게 활성화하지 않는다.~~ → D-22로 변경.
- **Reason**: 화면과 상태를 먼저 확정하면 Phase 03~05의 실제 연동이 정해진 UI 상태(로딩, 오류, 저장 불가 등)에 맞춰 진행된다.
- **Trade-off**: UI가 실제 데이터보다 먼저 만들어지므로 Mock Data가 Shared Schema와 어긋나지 않게 관리해야 한다. 자동 스크롤 수집이 이용정책이나 안정성 문제로 불가능하면 Phase 03에서 제품 흐름을 다시 결정해야 한다.
- **Verification**: 문서 변경만 했다. 코드에는 반영하지 않았다(Phase 02 이후).

## D-17. 디자인 토큰 구조 [사용자 확정 + Claude 제안]

- **Decision [사용자 확정]**: Figma 토큰을 기준으로 다크 단일 테마를 쓴다.
- **[Claude 제안]**
  - 원본 값은 `:root` CSS 변수(Figma 이름 주석), 유틸리티 연결은 `@theme inline`. shadcn 변수 이름을 유지해 shadcn 컴포넌트가 수정 없이 Figma 색을 쓴다.
  - `<html class="dark">` 고정: shadcn 컴포넌트에 들어 있는 `dark:` 보정 스타일을 항상 적용한다. 테마 전환 기능은 아니다.
  - 타이포그래피는 Tailwind `--text-*` 복합 토큰으로 정의해 클래스 하나가 Figma 텍스트 스타일 하나와 대응한다.
  - 커스텀 색 유틸리티 이름: `--color-body`(`text-body`), `--color-tertiary`(`text-tertiary`). 글자 크기 토큰 `text-body-md` 등과 이름이 겹치지 않는다.
- **Trade-off**: shadcn 컴포넌트를 새로 추가하면 기본 radius·색이 Figma와 다를 수 있어 화면 단계에서 맞춰야 한다.
- **Verification**: 성공(유틸리티 컴파일, validate, headless 렌더링, 실제 Chrome Side Panel 사용자 확인).

## D-18. Side Panel 화면 전환과 UI 의존성 추가 방식 [사용자 확정]

- **Context**: Side Panel은 `sidepanel.html` 한 페이지이고 주소창이 없다. 화면은 6개(S-01·02·03·05·06·07), 모달은 2개(M-02·03)다.
- **Decision**
  - 화면 전환은 라우터 라이브러리 없이 React state로 관리한다. 현재 화면과 그 화면에 필요한 데이터를 하나의 discriminated union 타입으로 표현한다.
  - shadcn 컴포넌트와 관련 의존성(lucide-react, sonner, react-day-picker 등)은 한꺼번에 설치하지 않고, 해당 컴포넌트를 쓰는 화면을 만들 때 추가한다.
- **Reason**: 화면 수가 적고 뒤로가기 목적지가 화면마다 고정되어 있어(기능명세서·Screen Flow) 히스토리 스택이나 URL이 필요 없다. 쓰지 않는 의존성을 미리 두지 않는다.
- **Trade-off**: 화면이 크게 늘거나 히스토리 기반 뒤로가기가 필요해지면 라우터 도입을 다시 검토한다. 컴포넌트를 추가할 때마다 shadcn 보정(CLAUDE.md shadcn 규칙)을 확인해야 한다.

## D-19. 범위 표기, 오류 코드 구조, 기록 보호 방향 [사용자 확정]

- **범위 표기**: 생성 중 ALL "처음부터 지금까지" / ALL 결과 종료 날짜 확인 시 "처음부터 YYYY.MM.DD까지", 미확인 시 "처음부터 생성 시점까지" / CUSTOM "YYYY.MM.DD — MM.DD"(연도가 다르면 양쪽 연도) / 하루 "YYYY.MM.DD 하루의 이야기". 저장한 이야기는 불변 스냅샷이라 재감상 시 현재까지의 대화를 포함하는 것처럼 표시하지 않는다.
- **오류 코드**: 수집·서버·클라이언트 오류의 발생 위치는 구분하되 UI는 하나의 코드 목록으로 처리한다. 기능명세서 오류 유형에 없는 기본 오류 `INVALID_REQUEST`, `INTERNAL_ERROR`를 포함한다.
- **기록 보호**: Locked 전용 화면은 MVP에서 제외되었다. 잠금 화면, 비밀번호, PIN, 회원가입, 인증 시스템과 관련 Schema를 추가하지 않는다. 실제 저장·조회의 안전한 접근 조건은 Phase 05에서 검토하고(→ D-22에서 과제 범위 제외로 변경), Room ID는 인증 수단으로 보지 않는다. 마크업에서는 Mock Data로 모든 저장 관련 UI 상태를 확인한다.
- **Schema 검증**: Zod 원본 + `z.infer`, shared에 Vitest 추가(구현 단계), 모든 Mock은 Schema로 검증. Gemini용 JSON Schema와 서버 최종 Zod 조건은 다를 수 있고, SDK·JSON Schema 호환은 Phase 04에서 검증한다.
- **입력 크기**: HTTP 본문 한도와 Gemini 입력량 한도를 구분하고, 구체 상한은 Phase 04 실측과 모델 제약으로 정한다.
- **Chrome 검증 우선순위**: P0 = iframe 통신, 대화 수집, 메시지 정확성, 날짜 필터링, 완료 판정, 세션 격리, Gemini 응답 검증. 자동 스크롤 이용정책과 외부 AI 데이터 처리 조건을 확인하기 전에는 실제 사용자 대화의 수집·외부 전송을 활성화하지 않는다(→ 수집은 D-24로 변경, 외부 전송은 Phase 04).
- **Status**: 문서 반영만 했다(`docs/recap-technical-specification.md`). 구현·검증 전.

## D-20. Shared Schema·Mock 구현 세부 [Claude 제안]

- **Context**: Phase 02에서 기술 문서 §4 설계를 구현했다. 문서에 정해지지 않았던 세부를 정해야 했다.
- **Decision**
  - KST 날짜는 +9시간 고정 오프셋으로 계산한다(`Intl` 없이). 미래 날짜 판단은 검증 시점마다 `getKstToday()`를 호출한다.
  - 빈 문자열 검증은 `/\S/` 정규식으로 하고 값을 trim하지 않는다(원문·생성 결과 보존).
  - 서버로 보내는 입력(`GenerateRecapRequest`와 하위 메시지)만 strict object로 정의 외 키를 거부한다. 응답·저장 데이터는 일반 object다.
  - `GeneratedRecap`은 CUSTOM 범위일 때 포함된 메시지 시각의 KST 날짜가 선택 기간 안인지 검증한다.
  - 저장 불가 사유는 `STORAGE_FULL`(S-06-D)과 `PROTECTION_NOT_READY`(기록 보호 조건 검증 전) 두 가지로 둔다. 인증·잠금 관련 타입은 만들지 않는다(D-19). → D-22에서 `PROTECTION_NOT_READY` 제거.
  - Vitest를 shared뿐 아니라 extension에도 추가한다. Mock과 화면 규칙이 extension에 있기 때문이다.
  - S-05 오류 사용자 문구는 아직 정하지 않는다. Figma 예시가 하나뿐이라 마크업 단계에서 Figma 기준으로 정한다.
- **Trade-off**: 한국이 일광절약시간을 다시 도입하면 고정 오프셋을 고쳐야 한다. Extension Vitest는 Node 환경이라 Chrome API와 jitless CSP 동작은 검증하지 않는다.

## D-21. 마크업 순서, 개발용 화면 메뉴, 범위 표기 통일 [사용자 확정 + Claude 제안]

- **마크업 순서** [사용자 확정]: 공통 뼈대 → S-01 → RecapView(S-06·S-07) → 확인 모달(M-02·M-03) → S-02·S-03 공통 + S-03 → S-02 → S-05. 재사용이 많은 컴포넌트를 먼저 만들고, 의존성과 인터랙션이 무거운 S-02(Calendar)는 뒤에 둔다.
- **개발용 화면 상태 메뉴** [사용자 확정]: 개발 빌드에서만 Side Panel 위쪽에 표시하고 Mock으로 각 상태를 렌더링한다. `import.meta.env.DEV` 조건의 동적 import로 프로덕션 번들에서 제외하고, 빌드 결과를 검색해 확인한다.
- **범위 표기** [사용자 확정]: S-05 범위 배지도 D-19 표기(`YYYY.MM.DD — MM.DD`)로 통일한다. Figma S-05의 `2026.11.25 ~ 2026.12.01`은 따르지 않는다.
- **본문 스크롤** [Claude 제안]: Figma 매핑의 shadcn ScrollArea 대신 `main`의 네이티브 `overflow-y-auto`를 쓴다. Radix ScrollArea는 내용을 `display: table` 래퍼로 감싸 S-01·빈 상태처럼 세로 가운데 정렬이 필요한 화면에서 높이 계산이 어렵고, 네이티브 스크롤은 키보드 스크롤을 그대로 지원한다. 화면 모양은 같다(`color-scheme: dark`로 스크롤바도 어둡게 표시).
- **워드마크 색** [사용자 확정]: Figma 화면 인스턴스는 PREVIOUSLY = 흰색, ON = text/secondary(회색)로 덮어써져 있지만, Design Tokens & Assets의 Logo/Full 원본 값(PREVIOUSLY = text/primary, ON = brand/300 보라)을 따른다.

## D-22. 기록 보호 조건을 과제 범위에서 제외 [사용자 확정]

- **Context**: 저장한 이야기는 `chrome.storage.local`(Chrome 프로필 단위)에 저장되어, 같은 프로필에서 제타 계정을 바꾸거나 다른 사람이 같은 프로필을 쓰면 보일 수 있다. 기존 결정(D-11·D-16·D-19)은 안전한 기록 보호 조건이 검증되기 전까지 저장·조회를 막도록 했다.
- **Decision**: 이번 과제는 실제 배포 서비스가 아니므로 기록 보호 조건(계정·사용자 구분, 잠금 안내)을 두지 않고 저장·조회·삭제를 활성화한다. 저장 불가 사유 `PROTECTION_NOT_READY`와 그 화면 상태를 제거하고, 기능명세서 F-11의 조건을 없애고 F-48a를 제외 처리했다.
- **Reason**
  - 제출·시연 환경은 본인 PC의 본인 Chrome 프로필이라 다른 사용자가 없다.
  - 같은 프로필 사용자는 이미 로그인된 제타에서 원본 대화를 볼 수 있어, 저장한 이야기만 막는 실익이 작다.
  - 제대로 구분하려면 제타 인증정보가 필요해 "인증정보 사용 금지" 규칙과 충돌하고, MVP에서 뺀 잠금·PIN이 다시 필요해진다.
  - 보호 조건으로 저장을 막으면 S-03 목록·S-07 다시 보기·삭제를 시연할 수 없다.
- **유지하는 원칙**: Room ID는 인증 수단이 아니다. 사용자가 명시적으로 저장할 때만 결과를 저장하고 원본 대화는 저장하지 않으며, 기기 밖으로 보내지 않는다(서버 DB 없음). 삭제 기능을 제공한다.
- **Trade-off**: 같은 Chrome 프로필을 쓰는 다른 사람이 저장한 이야기를 볼 수 있다. 과제 범위의 알려진 제한으로 두고, 실제 배포 전에는 다시 검토한다.

## D-23. S-05 오류·Toast 문구와 버튼 구성 [사용자 확정]

- **Context**: Figma S-05-E에는 "대화 수집 불완전" 예시 문구 하나만 있고("같은 레이아웃에 제목·설명·CTA만 교체"), 만들기 취소·채팅방 변경 Toast는 동작만 있고 문구가 없다.
- **Decision**: 마크업 7단계에서 정한 문구를 그대로 쓴다(`features/generation/generation-messages.ts`).
  - 오류 13개 제목·설명: 수집 불완전은 Figma 문구, 나머지 12개는 기능명세서 오류 유형별 처리 표의 액션에 맞춰 작성
  - Toast: 만들기 취소 "지난 이야기 만들기를 취소했어요.", 채팅방 변경 "채팅방이 바뀌어 지난 이야기 만들기를 멈췄어요."
  - 액션이 하나뿐인 오류(범위 다시 선택만, 돌아가기만)는 그 버튼을 주 버튼(default)으로 둔다.
- **Reason**: 같은 레이아웃에서 문구만 바꾸는 Figma 원칙을 따르고, 사용자가 다음에 할 일(다시 시도·기간 변경·나중에 다시)을 설명에서 바로 알 수 있게 했다.

## D-24. 자동 스크롤 수집을 과제 범위에서 구현·활성화 [사용자 확정]

- **Context**: D-11·D-19는 자동 스크롤 수집의 제타 이용정책상 허용 여부를 Phase 03에서 확인하고, 확인 전에는 실제 사용자 대화 수집을 활성화하지 않도록 했다. Phase 03 계획 중 제타 이용약관·운영정책 원문을 찾으려 했으나 접근하지 못했다(`zeta-ai.io/ko/terms`, `/terms`, `/ko/policy` 404, 홈페이지에서 약관 링크 미노출, 2026-12-05).
- **Decision**: 이 과제는 실제 배포가 아니라 제타 플러그인 팀에서 어떻게 일하는지를 보여 주는 과제이므로, 기술적으로 가능하면 자동 스크롤 수집을 구현하고 활성화한다. 약관 확인 결과가 아니라 과제 범위의 판단이다.
- **유지하는 원칙**: DOM 기반 수집만 한다(제타 내부 API·인증 토큰·쿠키 미사용). 사용자가 생성을 요청했을 때만, 현재 채팅방과 선택 범위만 수집한다. 원본 대화는 영구 저장하지 않는다. 수집 후 가능한 경우 원래 스크롤 위치로 복원한다. 실제 대화는 Git·fixture에 넣지 않는다.
- **범위 밖**: 외부 AI(Gemini)로 실제 대화를 보내는 데이터 처리 조건은 Phase 04에서 따로 다룬다.
- **Trade-off**: 이용정책상 허용 여부가 확인되지 않은 상태다. 과제 범위의 알려진 제한으로 두고, 실제 배포 전에는 제타 정책을 다시 검토한다.

## D-25. 제타 프레임 통신: Service Worker 없이 Side Panel이 직접 [Claude 제안]

- **Context**: 기술 문서 §2는 Background가 `sender.frameId`로 채팅 프레임 목록을 관리하는 구조를 제안했다. MV3 Service Worker는 약 30초 쉬면 멈추고, 그러면 메모리 목록이 사라져 `storage.session`과 재등록 처리가 필요하다.
- **Decision**:
  - Side Panel이 `tabs.sendMessage(tabId, CHAT_FRAME_HELLO)`로 탭의 모든 프레임에 묻는다. 채팅 프레임만 `runtime.sendMessage(CHAT_FRAME_HERE)`로 답하고, Side Panel은 `sender.frameId`·`documentId`로 프레임을 안다.
  - 짧은 요청은 `tabs.sendMessage(…, { frameId })`, 오래 걸리는 수집은 `tabs.connect(…, { frameId })` Port로 Side Panel과 프레임이 직접 주고받는다. Background는 툴바 클릭 → Side Panel 열기만 맡는다.
  - Manifest: `host_permissions`에 `https://zeta-ai.io/*`, `https://frame.pingpong.ai/*`를 추가한다. `tabs`·`storage`·`webNavigation` 권한은 추가하지 않는다(제타가 아닌 탭은 URL이 보이지 않으므로 NOT_ZETA로 본다).
  - 메시지는 Extension 전용 Zod Schema(`features/zeta/messages.ts`)로 받는 쪽에서 검증한다.
- **Reason**: Service Worker 수명과 상태 복구 문제를 없앤다. 패널을 닫으면 Port가 끊겨 수집 중단을 바로 알 수 있다. 권한이 가장 적다.
- **Trade-off**: 채팅 프레임 찾기에 짧은 대기(500ms)가 필요하다. 패널이 닫혀 있는 동안의 프레임 변화는 추적하지 않고, 패널을 열거나 탭·경로가 바뀔 때 다시 찾는다.

## D-26. 메시지 파서 테스트에 happy-dom 사용, 판단 근거가 없으면 UNKNOWN [사용자 확정 · Claude 제안]

- **Context**: 03-3 메시지 파서는 제타 채팅 iframe의 DOM을 받아 구조로 바꾸는 함수다. Vitest는 Node에서 돌고 Node에는 DOM이 없다. 또 콘솔로 확인한 구조에는 지문·대사를 가를 근거가 있는 곳(캐릭터 `p > em`)과 없는 곳(사용자 메시지의 맨 텍스트)이 섞여 있다.
- **Decision**:
  - `happy-dom`을 extension devDependency로 추가하고, DOM이 필요한 테스트 파일에만 `// @vitest-environment happy-dom`을 붙인다(사용자 확정 2026-12-05). 배포 번들에는 들어가지 않는다.
  - 테스트 fixture는 콘솔로 확인한 구조(클래스·중첩)를 흉내 낸 가상 HTML만 쓴다. 실제 대화는 넣지 않는다.
  - 파서는 근거가 있을 때만 값을 정한다. 사용자 메시지의 문단 종류, 화자 이름이 없는 말풍선의 역할은 UNKNOWN으로 둔다. 리롤인데 현재 슬라이드를 못 찾거나 글자 없는 요소(이미지 등)가 있으면 `hasUnparsedContent`로 표시하고 추측해서 채우지 않는다.
- **Reason**: jsdom보다 가볍고 빠르다. 전체 테스트 환경을 바꾸지 않아 기존 순수 함수 테스트에 영향이 없다. 추측으로 채운 값은 AI가 사실처럼 해석할 수 있어 "창작하지 않는다" 원칙과 어긋난다.
- **Trade-off**: happy-dom은 실제 Chrome과 세부 동작이 다를 수 있다. 실제 제타 DOM에서의 동작은 개발 빌드의 "보이는 메시지 파싱" 확인으로 따로 검증한다.

## D-27. 외부 AI(Gemini) 전송: 본인 가상 플롯 테스트 대화로 검증, 무료 API [사용자 확정]

- **Context**: D-16·D-19·D-24는 실제 대화를 외부 AI로 보내는 데이터 처리 조건을 Phase 04에서 다루기로 했다. Gemini 추가 약관(2026-03-23 발효)상 무료 서비스는 입력·출력이 제품 개선과 사람 검토에 쓰일 수 있고, 개인정보·기밀·민감정보 제출이 금지된다.
- **Decision** (2026-12-05):
  - 이 과제는 실제 서비스 출시가 아닌 채용 평가용 MVP이므로, 개발자 본인의 테스트 채팅방으로 검증한다.
  - Gemini 무료 API를 쓴다. 대신 직접 만든 가상 테스트 플롯과 개인정보·민감정보·기밀정보가 없는 창작 대화만 보낸다.
  - 목표는 제타 DOM 수집 → 메시지 정규화 → NestJS → Gemini → Zod 검증 → 지난 이야기 결과 화면까지 실제 흐름을 검증하는 것이다. 자동 수집 허용 범위가 확인되지 않은 환경이면 수동으로 확보한 테스트 대화로 검증한다.
  - 자동 테스트와 프롬프트 품질 평가에는 가상 대화 fixture를 쓴다. 본인 테스트 방 대화를 평가에 쓸 때는 Git에서 제외된 로컬 폴더(`apps/server/eval-local/`)에만 두고, 수치 결과만 기록한다.
  - 서버는 대화 원문과 생성 결과를 저장하거나 로그로 남기지 않는다. API 키는 서버에서만 다룬다.
  - 생성 버튼 아래 F-16 안내와 사용자의 명시적 생성 요청을 유지한다.
- **범위 밖**: 별도 인증 시스템, 개인정보 관리 기능, 공개 서버 배포.
- **Trade-off**: 일반 사용자 대상 실제 서비스로 배포할 때는 외부 AI 데이터 처리 조건(유료 등급 여부 포함), 사용자 동의, 연령 제한, 제타 이용정책을 별도로 검토해야 한다.

## D-28. Gemini 모델 · 입력/출력 한도 · 시간 제한 · 요청량 [Claude 제안, 실측 반영 · 사용자 확인]

- **Context**: 기술 문서 §5는 모델, 입력 크기, 결과 문자열 길이, 시간 제한을 Phase 04 실측으로 정하기로 했다. 서버에는 요청량 제한이 없었고, Express body 기본 한도는 100KB다.
- **Decision (잠정)**
  - 모델 `gemini-3.8-flash`(고정 Stable 버전, `-latest` 별칭 미사용, 환경변수로 교체 가능). thinking `low`(이 모델은 minimal 미지원).
  - 한도를 계층별로 나눈다: HTTP body 1MB(Express) · 대화 글자 수 120,000자(shared, 서버·Extension 공통) · Gemini 입력 토큰은 요청마다 세지 않고 글자 수 상한으로 대신 제한(`countTokens`를 부르면 호출이 2번이 되고 지연이 늘어남) · 출력 토큰 `maxOutputTokens` 8,192(생각 토큰 포함 예산) · 결과 문자열 최대 길이는 실측 후 Shared Zod에 추가.
  - 시간 제한: 서버 Gemini 120초(PROVIDER_TIMEOUT), Extension 150초(서버가 먼저 답하도록 더 길게). 처음 60초/90초에서 실측 후 변경.
  - 요청량: 서버 메모리 기준 동시 생성 1건, 분당 5건(RATE_LIMITED). Gemini 429도 RATE_LIMITED.
  - SDK HTTP 재시도는 `attempts: 1`로 끈다. 자동 재시도 없음.
- **Reason**: 무료 등급 한도와 비용을 보호하고, 사용자가 다시 시도할 때만 새 요청이 나가게 한다. 실측(45개 메시지 = 34KB)으로 1MB는 약 1,300개 메시지라 글자 수 상한보다 넉넉하다.
- **Trade-off**: 취소는 결과 반영을 멈출 뿐 이미 보낸 요청의 제공자 쪽 연산·비용을 멈춘다는 보장이 없다. 취소 직후 슬롯이 풀리면 제공자 처리 중에도 새 요청을 받을 수 있다(분당 상한이 비용 상한). 메모리 기준 제한은 서버 재시작 시 초기화되며, 공개 배포 전 인증·접근 보호가 따로 필요하다.
- **확정 조건**: 가상 fixture 실측(글자당 토큰 비율, 응답 시간, 생각·출력 토큰, 결과 문자열 길이)과 긴 텍스트 Mock 통과 여부를 근거로 값을 확정하고 이 항목을 갱신한다.
- **실측 결과 (2026-12-05, `gemini-3.8-flash` 무료 등급, 가상 fixture 7종 + 긴 대화 2건, 호출 10회)**
  - 글자당 토큰: 30,192자 → 입력 30,310토큰, 108,007자 → 106,150토큰. 한국어 대화는 약 1글자 = 1토큰, 고정 시스템 지시는 약 900토큰이다. **글자 수 상한 120,000자 유지**(약 12만 토큰, 모델 입력 한도 1,048,576의 약 12%).
  - 출력: 263~588토큰, 생각 토큰은 0으로 보고됨. **`maxOutputTokens` 8,192 유지**(MAX_TOKENS 0건).
  - 응답 시간: 9.8~58.2초. 같은 입력도 16초·31초로 흔들렸고, 108,007자도 43초라 입력 크기와 관계가 약하다(무료 등급 제공자 쪽 대기로 추정). 60초에서 1건이 시간 초과됐다. → **서버 120초, Extension 150초로 변경**(사용자 확인). S-05는 진행률 없는 화면이라 긴 대기를 감당할 수 있다.
  - Gemini 503(과부하)이 1건 났다. 자동 재시도 없이 `INTERNAL_ERROR`(S-05 "다시 시도")로 둔다. 별도 오류 코드는 만들지 않는다.
  - narrative 최소 2문단이 짧은 대화(메시지 2개)를 억지로 두 문단으로 나누게 만들었다. → **narrative 1~5로 Schema 변경**(사용자 확인, 기능명세서·기술 문서 함께 수정).
  - 결과 문자열 길이(최대 관측): 제목 18 · overview 121 · narrative 문단 230 · highlight 제목 16 · 항목 제목 17 · 항목 설명 62자. → **Shared Zod 최대 길이**(사용자 확인): 제목 60 · overview 300 · narrative 문단 800 · highlight 제목 40 · 항목 제목 60 · 항목 설명 300자. 실측보다 넉넉하게, 긴 텍스트 Mock(제목 56 · 문단 271 · 항목 제목 47 · 설명 135자)도 통과하도록 잡았다. 넘으면 INVALID_AI_RESPONSE. Gemini 응답 Schema는 `maxLength`를 지원하지 않아 모델에는 전달되지 않는다.

## D-29. 저장 키 · 생성 흐름 · 탭 전환 · 복사 [사용자 확정 + Claude 제안]

- **Context**: Phase 05에서 S-02 → S-05 → S-06, S-03/S-07, 저장·복사·삭제를 실제로 연결했다. 저장 위치는 D-11(chrome.storage.local)로 정해져 있었지만 키 구조, 생성 중 탭 전환, 복사 형식과 문구는 정해지지 않았다.
- **Decision**
  - **권한 [Claude 제안]**: `storage`만 추가한다. `unlimitedStorage`는 넣지 않는다(D-05 최소 권한). 용량 초과는 쓰기 실패로 받아 S-06 저장 불가(STORAGE_FULL)로 보여 주고, 기존 기록은 자동 삭제하지 않는다.
  - **저장 키 [Claude 제안]**: 채팅방마다 키 하나(`savedRecaps:v1:<roomId>` → `SavedRecap[]`). 다른 채팅방 기록을 읽지 않고, 개수·목록을 한 번에 읽는다. 읽을 때 항목마다 `SavedRecapSchema`로 검증해 통과한 것만 최근 저장 순으로 보여 준다. 검증에 실패한 항목(다른 버전·손상)은 목록에서 빼되 지우지 않는다. 같은 id는 한 번만 저장한다(F-41).
  - **생성 흐름 [Claude 제안]**: 생성 작업 하나 = 수집 → 서버 생성. 결과는 한 번만 정해지고, 취소·무효화 뒤의 늦은 응답은 버린다. 다시 시도는 같은 범위로 수집부터 새로 한다(자동 재시도 없음). S-05 "범위 다시 선택"으로 S-02에 돌아올 때, 선택 기간에 대화가 없었다면(NO_MESSAGES_IN_RANGE) S-02 범위 오류로 함께 보여 준다.
  - **탭 전환 [사용자 확정, 2026-12-05]**: 수집(자동 스크롤) 중에는 Phase 03 규칙대로 탭·채팅방·프레임이 바뀌면 바로 멈춘다(작업 종료 + Toast). 수집이 끝난 뒤의 생성·결과(S-06)·상세(S-07)는 **채팅방에 묶는다**. 제타가 아닌 탭에 잠깐 다녀와도 유지하고, 다른 제타 채팅방이 인식될 때만 취소·폐기하고 새 채팅방의 S-02로 간다(F-60). 이때 "다시 시도"는 수집부터 하므로 그 채팅방 탭이 열려 있어야 하며, 아니면 작업 종료 Toast로 안내한다.
  - **복사 [사용자 확정, 2026-12-05]**: 성공 Toast "지난 이야기를 복사했어요."(임시 문구 확정), 실패 Toast "복사하지 못했어요. 다시 시도해 주세요."(신규). 텍스트 형식 [Claude 제안]: 제목 / 범위 · 날짜 / `[섹션 제목]` + 내용을 화면 순서로, 항목은 `- 제목: 설명`. 빈 섹션과 내부 유형 이름은 넣지 않는다.
  - **삭제 실패 [Claude 제안]**: Figma에 문구가 없어 "삭제하지 못했어요. 다시 시도해 주세요." Toast를 띄우고 S-07에 머문다.
- **Trade-off**: 저장은 읽기-수정-쓰기라 같은 패널 안에서는 채팅방마다 한 줄로 세우지만, 여러 창이 동시에 같은 채팅방에 쓰면 마지막 쓰기가 이길 수 있다. 화면은 `storage.onChanged`로 다시 읽어 맞춘다. 과제 범위에서는 이를 허용한다.

## D-30. Figma와 의도적으로 다르게 둔 부분 [사용자 확정, 2026-12-05]

- **Context**: Phase 06-1에서 실제 코드와 Figma 디자인 데이터를 화면별로 대조했다(S-02-A·C, S-03-A, S-06-A·B·D, S-07-A. 나머지 화면은 Phase 02 대조 이후 코드 변경 없음). 문구와 토큰은 모두 일치했고, 아래 차이만 남았다.
- **Decision**
  - 현재 플롯 카드 라벨: Figma S-03은 "현재 플레이 중인 이야기", S-02는 "현재 플레이 중인 플롯"으로 다르다. 기능명세서 F-09와 S-02를 따라 **"플롯"으로 통일**한다(Phase 02에서 미뤄 둔 확인 완료).
  - Toast 그림자: Figma에는 없지만 어두운 배경에서 띄워 보이도록 **유지**한다.
  - 미해결 원형 표시: Figma S-06-D만 16px이고 다른 화면은 14px이다. **14px로 통일 유지**한다.
  - Toast 체크 표시는 글자 "✓" 대신 Lucide 아이콘(`Check`, 실패 시 `CircleAlert`)을 쓴다(아이콘 규칙, D-29 실패 Toast).
  - 미해결 원형은 첫 줄 글자 높이 가운데에 맞추려고 4px 내린다. 날짜 입력칸 높이 1px 차이는 무시한다.

## D-31. 화면 전환 시 키보드 포커스 이동은 과제 범위에서 제외 [사용자 확정, 2026-12-05]

- **Context**: Phase 06-4에서 화면이 바뀌면 새 화면 제목·헤더로 포커스를 옮기는 보완을 넣었으나, 실제 Chrome 확인에서 Tab이 뒤로가기 버튼으로 가지 않았다(원인 미확인).
- **Decision**: 화면 전환 포커스 이동은 이번 과제 범위에서 빼고 코드를 되돌린다. 키보드 조작은 Radix·shadcn 컴포넌트의 기본 동작(Tab 이동, 라디오 화살표, 대화상자 포커스 가둠·ESC·포커스 복귀)에 맡긴다.
- **Consequence**: 화면이 바뀐 뒤 포커스 위치는 브라우저 기본 동작을 따른다. 실제 배포 전 접근성 보완 항목으로 남긴다.

## D-32. 글자 없는 그림 메시지는 대화에서 빼고 완료 판정한다 [2026-12-05, 추천안 구현 후 사용자가 실제 재수집으로 확인]

- **Context**: Phase 06-2 긴 테스트 방의 플롯 도입부가 그림(만화 컷) 메시지였다. 말풍선 없이 `button > img`만 있고 글자가 없어, 파서가 "읽지 못한 부분"으로 막아 전체 범위 생성이 불가능했다.
- **Decision**: 말풍선(`.chat`)이 없고, 이미지가 있으며, 아바타와 글자가 없는 행만 그림 메시지(`imageOnly`)로 보고 선택 범위 메시지·서버 입력에서 뺀다. 나머지가 모두 읽히면 COMPLETE. 말풍선 안 이미지, 로딩 표시, 처음 보는 구조는 지금처럼 INCOMPLETE.
- **Consequence**: 그림 안의 글자(예: 시간 경과 문구)는 지난 이야기에 반영되지 않는다(OCR·이미지 전송은 MVP 범위 밖). 그림만 있는 범위는 NO_MESSAGES.
- **선택지**: ② 지금처럼 막기(그림 도입부 플롯은 전체 범위 생성 불가), ③ 읽지 못한 부분 모두 건너뛰기(모르는 구조의 글 누락을 COMPLETE로 판단할 위험) — 추천안 ①로 구현.

## D-33. 제출 버전 1.0.0과 README 스크린샷 위치 [사용자 확정, 2026-12-05]

- **Context**: Phase 07 제출 준비. 패키지 버전이 0.0.0이었고, README에 주요 기능 화면을 보여 줄 스크린샷이 필요했다.
- **Decision**
  - 루트·extension·server·shared `package.json`의 `version`을 **1.0.0**으로 올린다. Manifest 버전과 제출 ZIP 이름(`previously-on-1.0.0-chrome.zip`)이 따라 바뀐다.
  - README 스크린샷은 `docs/images/readme/`에 두고 커밋한다(01-entry ~ 08-saved-detail, README에서 너비 300px). 프로덕션 빌드(DEV 메뉴 없음)를 일반 Chrome에 로드해 개발자 본인의 가상 플롯 테스트 방으로 찍는다(D-27).
  - 기능명세서는 고치지 않는다. 구현 중 정한 세부 동작(D-29·D-31·D-32)은 기술 명세에 적는다.
  - 제출은 GitHub 저장소 링크로 한다(과제 안내). `.output/`은 Git에서 빠지므로 ZIP을 따로 배포하지 않고, README에 `pnpm build` → `chrome-mv3` 압축해제 로드 순서로 설치·실행을 안내한다. ZIP(`pnpm zip:extension`)은 선택 사항으로 남긴다.
