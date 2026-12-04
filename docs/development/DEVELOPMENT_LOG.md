# DEVELOPMENT LOG

실제로 수행한 작업과 검증 결과만 기록한다. 결과 표기: **성공 / 실패 / 미검증**.

---

## Phase 01. Project Initialization — 2026-12-04

### 목적

기능 구현 전에 이후 개발을 안정적으로 이어갈 수 있는 모노레포 초기 환경(Extension, Server, Shared, 품질 도구, 문서)을 구축하고, 실제 설치·실행·연결·빌드로 검증한다.

### 시작 상태

- 작업 디렉터리 `chrome-extension/`는 비어 있었고 Git 저장소도 아니었다. 기존 제품 기획과 기술 PoC 문서도 없었다.
- 환경: macOS, Node 24.9.0, pnpm 9.4.0, Git 2.39.3, Google Chrome 158.0.8127.108.

### 수행 작업

1. `git init` (브랜치 `main`, **커밋 없음**).
2. 루트 구성: `package.json`(scripts, `packageManager: pnpm@9.4.0`, engines), `pnpm-workspace.yaml`, `turbo.json`, `biome.json`, `.gitignore`, `.gitattributes`(Nest 템플릿에서 루트로 이동), `.nvmrc`.
3. `packages/shared`: Health Check Zod Schema와 `z.infer` 타입, ESM tsc 빌드.
4. `apps/extension`: `wxt init -t react`로 생성 → 템플릿 정리 → Side Panel과 Background → Tailwind v4 → shadcn Button → TanStack Query → 서버 연결 확인(dev-tools).
5. `apps/server`: `nest new --type esm`(Vitest)으로 생성 → 템플릿 정리 → HealthModule, Controller, Service → env 로더 → 단위 테스트와 e2e 테스트.
6. `.vscode/settings.json`, `.vscode/extensions.json`.
7. 문서: `CLAUDE.md`, `README.md`, `docs/development/{DEVELOPMENT_LOG,DECISIONS}.md`, `docs/{product,technical}/README.md`.

### 주요 파일

| 파일                                                           | 내용                                                                                     |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `turbo.json`                                                   | build/typecheck/test/dev/zip task, `^build` 의존성, 원격 캐시 off, Extension env 캐시 키 |
| `biome.json`                                                   | 공통 스타일, Extension(React, Tailwind, TanStack)과 Server(데코레이터) override          |
| `apps/extension/wxt.config.ts`                                 | Manifest, host_permissions hook, dev 포트 3100, 개발 프로필, zip 이름, Tailwind 플러그인 |
| `apps/extension/entrypoints/background.ts`                     | `setPanelBehavior({ openPanelOnActionClick: true })`                                     |
| `apps/extension/entrypoints/sidepanel/*`                       | React 진입점, QueryClientProvider, 초기 화면                                             |
| `apps/extension/lib/{config,api-client,query-client,utils}.ts` | API 주소, `fetchHealth`(timeout, 스키마 검증, 오류 메시지), QueryClient 기본값, `cn`     |
| `apps/extension/features/dev-tools/server-health-check.tsx`    | 개발 검증용 서버 연결 확인                                                               |
| `apps/extension/styles/globals.css`                            | Tailwind v4와 Semantic Token                                                             |
| `apps/server/src/config/env.ts`                                | `.env` 로드와 Zod 검증(HOST, PORT)                                                       |
| `apps/server/src/health/*`                                     | Module, Controller, Service, spec                                                        |
| `apps/server/test/health.e2e-spec.ts`                          | HTTP 계약과 CORS 헤더 없음 검증                                                          |
| `packages/shared/src/health.ts`                                | `HealthResponseSchema`, `HealthResponse`, `HEALTH_SERVICE_NAME`                          |

### 발생한 문제와 해결

| #   | 문제                                                                                                                         | 원인                                                                                                                                                                                                                                                             | 해결                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `wxt init`이 `apps/extension/.git`을 생성                                                                                    | init 기본 동작 (`--no-git` 기본값 표기와 다름)                                                                                                                                                                                                                   | 생성 직후 템플릿 산출물임을 확인하고 삭제. 루트 저장소 하나로 관리                                                                                             |
| 2   | 루트 `node_modules`에 eslint 존재                                                                                            | `web-ext → addons-linter`의 필수 의존성 + pnpm 기본 public-hoist(`*eslint*`)                                                                                                                                                                                     | 프로젝트 Lint에는 쓰지 않음. VSCode에서 `eslint.enable: false`                                                                                                 |
| 3   | `shadcn add button`이 파일을 `apps/components/ui/`에 생성                                                                    | WXT 생성 tsconfig의 `paths`가 `.wxt/` 기준(`..`)이라 CLI가 잘못 해석                                                                                                                                                                                             | Extension tsconfig에 `"@/*": ["./*"]` 명시. 잘못 생성된 파일 삭제 후 재실행                                                                                    |
| 4   | shadcn이 `cn` npm 패키지를 설치하고 Button이 `"cn"`을 import. `radix-ui`와 `cva`는 미설치                                    | shadcn 4.24 radix-nova 레지스트리가 `cn` 패키지를 사용                                                                                                                                                                                                           | `cn` 제거, import를 `@/lib/utils`로 변경, `radix-ui`와 `class-variance-authority` 직접 설치                                                                    |
| 5   | Biome `useImportType`이 Nest DI import를 `import type`으로 바꾸는 Safe fix 제안                                              | 생성자 파라미터 타입만 보고 런타임 메타데이터 필요성을 판단하지 못함                                                                                                                                                                                             | Server 범위에서 규칙 off. 음성 검증: `import type` 적용 시 DI 테스트 3개 실패, 원복 시 통과                                                                    |
| 6   | 파라미터 데코레이터 파싱 오류                                                                                                | Biome 기본 파서 설정                                                                                                                                                                                                                                             | Server override에 `unsafeParameterDecoratorsEnabled: true`. override 밖 경로에서는 오류가 재현됨을 확인                                                        |
| 7   | Tailwind 클래스 정렬이 `check --write`로 적용되지 않음                                                                       | 규칙 fix가 기본 unsafe                                                                                                                                                                                                                                           | 해당 규칙만 `fix: "safe"`로 재분류 (class 순서는 CSS 결과에 영향 없음)                                                                                         |
| 8   | Shared의 **런타임 JS만** 바뀌면 Server dev가 재시작되지 않음                                                                 | Nest watch(tsc)는 Shared `.d.ts` 변경만 감지                                                                                                                                                                                                                     | `nest start --watch --exec "node --watch"`. 재검증: 런타임 전용 변경 시 재시작 1→2, 타입 변경 시 즉시 반영                                                     |
| 9   | WXT dev 서버가 `127.0.0.1:3000`을 점유해 NestJS와 충돌                                                                       | WXT 기본 포트 3000~3010                                                                                                                                                                                                                                          | `dev.server.port: 3100`, `strictPort: true`. `pnpm dev`로 두 서버가 3000과 3100에 동시에 뜨는 것을 확인                                                        |
| 10  | `.env` 없이 `wxt prepare`(postinstall) 실패 → 새 clone에서 `pnpm install`이 깨짐                                             | manifest 함수가 prepare에서도 평가되며 API URL 누락 시 throw                                                                                                                                                                                                     | host_permissions 생성과 검증을 `build:manifestGenerated` hook으로 이동. prepare 성공, build는 명확한 메시지로 실패                                             |
| 11  | ZIP 이름 `previously-onextension-0.0.0-chrome.zip`                                                                           | 스코프 패키지명에서 이름 생성                                                                                                                                                                                                                                    | `zip.artifactTemplate: 'previously-on-{{version}}-{{browser}}.zip'`                                                                                            |
| 12  | 문서 작성 후 `pnpm check` 실패                                                                                               | Biome 2.6이 Markdown(`.md`)도 포맷 대상으로 검사                                                                                                                                                                                                                 | `pnpm format`으로 표 정렬만 변경(내용 동일), 재검증 통과                                                                                                       |
| 13  | (사용자 보고) `pnpm dev` 시 Side Panel 콘솔에 dev 서버(`localhost:3100`) 스크립트 CORS 차단, `ws://localhost:3000` 연결 실패 | #10 수정 때 hook이 `host_permissions`를 **덮어써서** WXT가 dev 빌드에 넣는 `http://localhost/*`가 사라짐. 당시 dev 실행은 hook 이전, headless 검증은 프로덕션 빌드로만 해서 놓침. `ws://…:3000`은 포트 변경 전 첫 dev 실행의 흔적으로 추정(현재 산출물에는 없음) | hook을 추가(merge) 방식으로 변경. dev 빌드를 headless Chrome으로 검증: 콘솔 오류 0건, 서버 연결 성공, HMR 반영 확인. 프로덕션 권한은 그대로 `127.0.0.1:3000`만 |

### 검증 결과

| 항목                            | 명령                                                                             | 결과       | 비고                                                                                                                   |
| ------------------------------- | -------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| 설치 재현성                     | `pnpm install --frozen-lockfile`                                                 | 성공       | npm/yarn lockfile 없음                                                                                                 |
| Biome                           | `pnpm lint` / `format:check` / `check`                                           | 성공       | 45 files (Markdown 포함)                                                                                               |
| 타입 검사                       | `pnpm typecheck`                                                                 | 성공       | shared build → 3 packages                                                                                              |
| 테스트                          | `pnpm test`                                                                      | 성공       | server 5 tests (unit 3, e2e 2). extension과 shared는 test 스크립트가 없어 **대상 아님**                                |
| 전체 빌드                       | `pnpm build`                                                                     | 성공       | shared → extension, server 병렬                                                                                        |
| 통합 검증                       | `pnpm validate`                                                                  | 성공       | 타입 오류를 넣으면 exit 2로 실패하는 것도 확인                                                                         |
| 서버만 빌드                     | `pnpm build:server`                                                              | 성공       | scope: server(+shared), extension 미포함                                                                               |
| Extension 빌드                  | `pnpm build:extension`                                                           | 성공       | `.output/chrome-mv3/`                                                                                                  |
| ZIP                             | `pnpm zip:extension`                                                             | 성공       | `.output/previously-on-0.0.0-chrome.zip`, 10 files                                                                     |
| Manifest                        | 빌드 결과 확인                                                                   | 성공       | MV3, `permissions: [sidePanel]`, `host_permissions: [http://127.0.0.1:3000/*]`, `side_panel`, `action`, min Chrome 116 |
| 서버 prod 실행                  | `pnpm start:server` + `curl /health`                                             | 성공       | `{"status":"ok","service":"previously-on-server"}`, Gemini 키 없이 실행                                                |
| 바인딩                          | `lsof`, LAN IP로 curl                                                            | 성공       | `127.0.0.1:3000`만 LISTEN, LAN IP 접근 불가                                                                            |
| env 처리                        | 셸 PORT 우선, 잘못된 PORT, `.env` 없음                                           | 성공       | 오류 메시지에 값 미출력, `.env` 없으면 기본값                                                                          |
| dev 전체                        | `pnpm dev`                                                                       | 성공       | shared dist 삭제 상태에서 시작해도 선행 빌드 후 dev 시작. 서버 3000, WXT 3100                                          |
| Shared → Server dev 반영        | 소스 임시 수정                                                                   | 성공       | 타입 변경과 런타임 전용 변경 모두 반영                                                                                 |
| Extension dev 모드 / HMR        | WXT dev 빌드 + headless Chrome                                                   | 성공       | 콘솔 오류 0건, `App.tsx` 수정이 열린 Side Panel에 반영 (#13 수정 후)                                                   |
| 개발용 Chrome 실행              | `pnpm dev:extension`                                                             | 성공       | `--user-data-dir=./.wxt/chrome-data` 적용, `Default/` 생성                                                             |
| 개발용 프로필 유지(로그인)      | —                                                                                | **미검증** | 사용자 확인 필요                                                                                                       |
| Side Panel 렌더링, 스타일, 연결 | headless Chrome 158 + puppeteer-core(scratchpad 임시 설치, 프로젝트 의존성 아님) | 성공       | 아래 상세                                                                                                              |
| Toolbar 클릭 → Side Panel 열림  | 실제 Chrome (`pnpm dev`)                                                         | 성공       | 사용자 확인: Side Panel 표시 + "연결 성공: previously-on-server (ok)"                                                  |
| API URL 변경                    | `.env.production`과 셸 변수                                                      | 성공       | manifest와 번들 반영, cache miss, 원복 시 cache hit                                                                    |
| .gitignore                      | `git check-ignore`                                                               | 성공       | `.env*`(example 제외), `.wxt`, `.output`, `dist`, `.turbo`, `coverage/`, 로그                                          |
| 비밀정보                        | 캐시와 산출물 grep                                                               | 성공       | `.turbo`, `.output`, `dist`에 `GEMINI_API_KEY` 없음                                                                    |

**headless Chrome 검증 상세** (빌드된 `.output/chrome-mv3` 로드, 임시 프로필, 360×640)

- Background SW 로드, `sidePanel.getPanelBehavior()` → `{"openPanelOnActionClick":true}`
- 런타임 권한: `["sidePanel"]`, `["http://127.0.0.1:3000/*"]`
- 렌더링: 제목, 슬로건, 버튼. body 배경 `oklch(1 0 0)`, muted `oklch(0.556 0 0)`, Button `data-variant=outline`, 32px, radius 10px
- 서버 중지 → "연결 실패: 서버에 연결할 수 없습니다…" (크래시 없음)
- 서버 실행 → "연결 성공: previously-on-server (ok)" (Shared Schema 검증 통과)
- 권한 없는 `127.0.0.1:3101` 요청 → CORS로 차단 (host_permissions가 통신을 허용하는 근거임을 확인)

### 미검증 사항 (사용자 확인 필요)

- 개발용 프로필에서 제타 로그인 유지 (dev 재시작 후)
- VSCode에서 Biome Format on Save, Tailwind IntelliSense 동작

### 남은 작업

- 기존 제품 기획과 기술 PoC 문서를 `docs/product`, `docs/technical`에 추가 (사용자 제공)
- 다음 Phase: 제타 채팅방 인식(Content Script) → 대화 수집, 검증 → Gemini 연동 → 지난 이야기 UI → 저장(보호 정책 검증 후)

---

## Phase 01-1. 커밋 규칙 — 2026-12-04

- **목적**: Biome 오류 커밋 차단, Conventional Commits 메시지 강제, Claude Code 커밋 절차 정의.
- **수행**: `husky@9.1.7` 추가(root devDependency, `prepare: "husky"`). `.husky/pre-commit`(Biome staged 검사), `.husky/commit-msg`(형식 검사), `.claude/skills/commit/SKILL.md` 작성. CLAUDE.md와 README에 반영. 결정 사항은 DECISIONS D-15.
- **검증**
  - `git config core.hooksPath` → `.husky/_`: 성공
  - commit-msg 16개 경우: 성공
  - pre-commit, 임시 index 사용(실제 index는 건드리지 않음): 스테이징 없음 exit 0, 정상 파일 exit 0, 오류 파일 exit 1, 성공
  - 실제 `git commit` 흐름: 성공. 첫 커밋 `134f350`에서 pre-commit(Biome 46 files)과 commit-msg가 실행·통과했다. 이후 `origin/main`에 push했다.
  - 사용자 요청으로 커밋 메시지에 AI attribution(`Co-Authored-By`)을 넣지 않기로 하고, commit 스킬에 반영했다.

---

## Phase 01-2. 폰트 적용 — 2026-12-04

- **목적**: Side Panel에 Pretendard 적용.
- **수행**: 사용자가 `apps/extension/assets/fonts/subset-PretendardVariable.woff2`를 추가했다(fontTools로 확인: family `Pretendard Variable`, wght 45–930, 한글 11,172자, SIL OFL 1.1). `globals.css`에 `@font-face`(가변 굵기 범위)와 `@theme`의 `--font-sans`를 추가했다.
- **문제**: 빌드 후에도 body가 `system-ui`로 렌더링되었다. CDP `getMatchedStylesForNode`로 확인해 보니 Chrome이 Extension 페이지에 `body { font-family: system-ui, …; font-size: 75% }`를 레이어 없이(origin `injected`) 주입하고 있었다. `@layer base` 안의 body 규칙은 레이어 밖 규칙보다 우선순위가 낮아 적용되지 않았다. 같은 이유로 크기를 지정하지 않은 텍스트는 12px(75%)로 표시되고 있었다.
- **해결**: body의 `font-sans text-base` 규칙을 `@layer` 밖으로 옮겼다.
- **검증** (headless Chrome, 프로덕션 빌드)
  - 폰트 파일이 해시와 함께 번들에 포함됨(2.06 MB), 로드 실패 요청 없음: 성공
  - `document.fonts` 상태 `loaded`, CDP `getPlatformFontsForNode` 기준 h1·p·button 모두 `Pretendard Variable (custom)`으로 렌더링: 성공
  - 실제 Chrome Side Panel 화면 확인: 미검증(사용자 확인 필요)
- **라이선스**: OFL 1.1은 재배포 시 라이선스 전문을 함께 두도록 요구한다. 사용자 결정으로 이번에는 `LICENSE` 파일을 포함하지 않았다.

---

## Phase 01-3. dev 콘솔 오류 정리 — 2026-12-04

### `ws://localhost:3000` 연결 실패 (사용자 보고)

- **원인**: 개발용 프로필 `Service Worker/ScriptCache`에 **15:23에 저장된 `background.js`**(WXT 기본 포트 3000으로 처음 dev를 실행했을 때의 빌드)가 남아 계속 실행되고 있었다. 디스크의 현재 `background.js`와 Side Panel 청크는 `ws://localhost:3100`이다. Side Panel DevTools는 background Service Worker의 로그도 함께 보여 줘서 Side Panel 오류처럼 보였다.
- 새 프로필을 쓰는 headless 검증에서는 재현되지 않았다. 앞서 #13에서 "이전 dev 실행의 흔적"으로 추정했지만, 이번에 캐시 위치까지 확인했다.
- **해결**: 개발용 Chrome `chrome://extensions`에서 Extension을 새로고침했다. 이때 개발용 프로필의 **개발자 모드가 꺼져 있어** Extension이 비활성화되었다. WXT는 CDP로 설치해 개발자 모드 없이도 동작하지만, 수동 새로고침에는 Chrome의 일반 규칙이 적용된다. 개발자 모드를 켜서 해결했다(설정은 프로필에 유지). README 실행 안내에 반영했다.
- **결과**: 사용자 확인, 오류 사라짐.

### Zod `eval` CSP Issue

- **원인**: Zod 4는 객체 스키마를 정의할 때 `new Function("")`으로 eval 가능 여부를 확인한다(`allowsEval`). MV3 CSP가 이를 차단하고, Zod는 일반 검증 방식으로 문제없이 동작하지만 Chrome이 CSP 위반을 Issues에 기록한다.
- **해결**: `apps/extension/lib/zod-config.ts`에서 `z.config({ jitless: true })`를 실행하고, `main.tsx`의 **첫 import**로 둔다. 확인 코드가 스키마 정의(Shared import) 시점에 실행되기 때문이다. Extension에 `zod`를 직접 의존성으로 추가했다(Shared와 같은 4.6.7 한 벌). 서버는 eval이 허용되므로 기본값을 유지한다.
- **검증** (headless Chrome, `securitypolicyviolation` 이벤트 수집): 수정 전 2건, 수정 후 **0건**. 두 경우 모두 서버 연결 확인은 성공했다. `pnpm validate` 통과.
