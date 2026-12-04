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

---

## Phase 01-4. 최종 제품 명세 반영 (문서 정합성) — 2026-12-04

- **목적**: 확정된 기능명세서 v3.0(`docs/product/functional-specification.md`, 사용자 추가)과 Figma 최종 디자인에 맞춰 README와 CLAUDE.md를 갱신하고, Phase 02(UI 마크업) 시작 전 개발 순서를 바꾼다. 소스 코드와 설정은 바꾸지 않았다.
- **참고 자료 확인**
  - 기능명세서 v3.0: 저장소에 있음(Git 미추적 상태로 추가됨).
  - Figma: Figma 데스크톱 앱 MCP(`figma-desktop`)로 열린 파일의 `디자인` 페이지에 접근했다. 화면별 프레임과 Note, Screen Flow, Design Tokens & Assets, shadcn/ui 컴포넌트 설계를 확인했다. 레이어 이름과 실제 표시 텍스트가 다른 경우가 있어(예: S-02-A Note 레이어 이름은 "S-04 AI 전송…", 실제 문구는 "S-05 생성 진행") 충돌 여부는 스크린샷으로 확인했다. 파일 공유 링크는 확인하지 못했다.
  - 별도 제품 기획서, IA, User Flow, 화면명세서, 기술 PoC 문서는 저장소에 없다. 새로 만들지 않았다.
- **제품 방향 변경 (사용자 확정)**
  - 별도 AI 전송 동의 모달·체크박스 제외 → 생성 버튼 주변 안내로 대체. 실제 이용 환경의 동의·데이터 처리 요건은 유지.
  - 대화 수집은 자동 스크롤을 기본 구현 목표로 변경(기존 CLAUDE.md: "허용 미확인 시 수동 스크롤 기본"). 안정성과 이용정책 허용 여부는 Phase 03에서 검증.
  - 생성 진행은 한 화면, 순환 문구(약 3초), 진행률·예상 시간 없음, 완료 시 자동 이동.
  - S-06 저장 성공 시 화면 유지 + Toast + "보러 가기", S-07은 복사·삭제. 플레이 복귀는 Side Panel 닫기.
  - MVP 제외 추가: 설정 화면, 임시 결과 저장·복구, Locked·Not Found 전용 화면, 새로운 이야기 만들기·다시 이야기 속으로 전용 버튼, 검색·필터, 편집·재생성, 테마 전환.
  - 다크 테마 기본.
- **개발 순서 변경 (사용자 확정)**: 01 Initialization → 02 UI Markup & Component → 03 Zeta Integration & Collection → 04 Gemini & Server → 05 Feature Integration → 06 QA & UI Refinement → 07 Submission. 서버 배포는 핵심 기능 이후 필요 시 별도. Phase 01의 "남은 작업" 항목(이전 순서)은 기록으로 남겨 두고 수정하지 않았다.
- **수정 파일**: `README.md`, `CLAUDE.md`, 이 파일, `DECISIONS.md`(D-16).
- **README 반영**: 사용자 확인 사항(실제 Chrome에서 Side Panel 실행, React UI 렌더링, Health Check 연결, 개발용 프로필에서 제타 접속)을 현재 상태에 반영했다. "배포 시 환경변수만 바꾸면 된다"는 표현을 체크리스트 충족이 필요하다는 내용으로 고쳤다.
- **검증**: `pnpm check`(Markdown 포맷 포함) — 아래 결과 참고. 코드 변경이 없어 typecheck·test·build는 실행하지 않았다.

### 기능명세서와 Figma의 불일치 (사용자 판단 필요, 임의 결정하지 않음)

| #   | 항목                      | 기능명세서                                          | Figma                                                                                                                |
| --- | ------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1   | S-07 이야기 정보          | F-47: 이야기 범위, **생성일 및 저장일** 표시        | S-07-A 메타 줄은 "2026.11.25 — 12.01 · 12월 2일 저장"(생성일 없음). Note는 "생성일과 실제 플레이 기간을 구분해 표기" |
| 2   | 기록 접근 조건 변경 시    | Locked 전용 화면 제외                               | S-07-A Note: "기록 접근 조건 변경 시 즉시 내용 숨기고 Locked 안내"                                                   |
| 3   | M-03 표시 조건            | 새로운 이야기 만들기 전용 버튼 제외, 뒤로가기에서만 | M-03 Note: "[뒤로가기] 또는 [새로운 이야기 만들기]를 누르면 표시"                                                    |
| 4   | S-05 오류 액션            | 다시 시도(F-35), 범위 다시 선택(F-36)               | S-05-E Note에 "전체 대화 없음 / 사용량 제한 → [돌아가기]" 액션 추가                                                  |
| 5   | S-02 저장 개수 표시       | F-11: 저장 개수 표시                                | S-02-A Note: "탭의 저장 개수는 기록 보호 조건 충족 시에만 표시"(보호 정책과는 정합)                                  |
| 6   | AI 전송 안내 문구         | (이번 요청) 자체 서버를 거쳐 Google Gemini에 전달   | S-02 문구: "선택한 대화는 지난 이야기 생성을 위해 Google Gemini로 전달돼요."(자체 서버 언급 없음)                    |
| 7   | 화면 ID 표기 (Figma 내부) | —                                                   | S-03-D 프레임의 Note 제목이 "S-03-E"로 표기됨                                                                        |

**해결 (사용자 결정: Figma가 기준)** — 기능명세서(`docs/product/functional-specification.md`)를 수정했다. 버전 번호는 바꾸지 않았다.

- 1 → F-47을 "에피소드 제목, 이야기 범위(실제 플레이 기간), 저장일"로 변경. 콘텐츠 구성의 생성일에 "저장한 이야기 상세에서는 저장일로 표시" 추가.
- 2 → F-48a 기록 접근 제한 안내 추가(상세 화면 안의 상태. "별도 기록 보호 전용 화면" 제외 항목은 유지).
- 4 → F-34·F-35 보완, "오류 유형별 처리" 표 추가(돌아가기 포함). Figma에는 [돌아가기]의 이동 위치가 적혀 있지 않아 사용자에게 확인했다. 사용자 확인: 메인(S-02)으로 이동 → 명세서에 반영.
- 5 → F-11에 "기록 보호 조건을 충족한 경우에만" 추가.
- 6 → F-16을 Figma 문구로 변경. CLAUDE.md AI Rules와 DECISIONS D-16도 같은 내용으로 수정.
- 3 → 명세서 변경 없음. Figma 안에서도 S-06-A Note("새로운 이야기 만들기 버튼 없음")와 범례가 M-03 Note와 충돌하므로, M-03 Note의 해당 문구를 Figma 쪽 잔여 표기로 보고 사용자 확인을 요청했다. 사용자 확인: 새로운 이야기 만들기 버튼은 없다. M-03은 S-06 미저장 상태의 뒤로가기에서만 표시한다.
- 7 → 명세서 변경 없음(Figma 내부 표기 문제).

---

## Phase 02-1. 디자인 토큰 — 2026-12-04

- **목적**: Figma 디자인 토큰을 `apps/extension/styles/globals.css`에 반영한다(UI 마크업의 기반).
- **Figma 확인 (figma-desktop MCP)**: `get_variable_defs`(Design Tokens & Assets, S-06-A), `get_design_context`(Type tokens), 스크린샷(Color tokens, 토큰 → shadcn CSS 변수 표).
- **수행**
  - 색상: shadcn 변수를 Figma 매핑 표대로 교체(배경 `#151516`, primary `#8E6BFF` 등). 표에 없는 `card-foreground`, `popover-foreground`, `secondary-foreground`는 text/primary로 채웠다. shadcn에 없는 Figma 토큰은 이름 그대로 CSS 변수로 추가하고 유틸리티로 노출했다(`text-body`, `text-tertiary`, `border-border-strong`, `bg-brand-600`, `border-brand-border`, `text-accent-pink`, `bg-danger-soft`, `text-warning`, `bg-warning-soft`, `text-success`, `bg-overlay`).
  - 다크 단일 테마: 라이트 값과 `.dark` 블록을 지우고 `:root`에 다크 값을 두었다. `color-scheme: dark`. shadcn 컴포넌트의 `dark:` 보정 클래스가 항상 적용되도록 `sidepanel/index.html`에 `<html class="dark">`를 추가했다.
  - Radius: sm 6 · md 10 · lg 14 · xl 20px.
  - Typography: Figma 텍스트 스타일 12개를 Tailwind `--text-*`(크기·행간·자간·굵기)로 정의했다. 예: `text-title-lg`, `text-body-reading`, `text-overline`. Figma 자간은 % 단위라 em으로 옮겼다(`get_design_context`에서 26px × -1% = -0.26px 확인).
  - Spacing: Figma `spacing-N` = N × 4px로 Tailwind 기본 스케일과 같아 재정의하지 않았다.
  - body 기본 텍스트를 Figma body/md(14px/1.6)로 바꾸고 `word-break: keep-all`(Figma 개발 메모)을 적용했다.
- **검증**
  - Tailwind 컴파일러(`@tailwindcss/node`)로 새 유틸리티 생성 확인: 성공(`text-title-lg` → 1.25rem / 1.4 / -0.005em / 700 등).
  - `pnpm validate`: 성공.
  - headless Chrome(프로덕션 빌드, 360px): body 배경 `rgb(21,21,22)`, 글자 `rgb(243,243,246)`, 14px/22.4px, Pretendard, `keep-all`, muted `rgb(163,163,174)`, 콘솔 오류 0건: 성공.
  - 실제 Chrome Side Panel 화면: 성공(사용자 확인, 어두운 배경으로 표시).
- **영향**: 기존 Button은 `rounded-lg`라 radius가 10px → 14px로 바뀌었다. 버튼 모양은 컴포넌트 단계에서 Figma와 맞춘다.

---

## Phase 02-2. 브랜드 에셋 — 2026-12-04

- **Figma 확인 (원격 Figma MCP)**: Logo/Mark(25:5), Logo/Full(25:11), Loading/StoryWeave(25:21)의 `get_design_context`. Loading/StoryWeave에는 정지 화면만 있고 모션 정보가 없었다(`get_metadata`에 `hasMotion` 없음). 컴포넌트 설명에 "개발용 애니메이션 SVG: previously-on-loading.svg (2.4s 루프)"가 적혀 있어 사용자에게 파일을 받았다.
- **추가 파일** (`apps/extension/assets/images/`)
  - `logo-mark.svg`: Figma에서 내려받은 원본 그대로(48×48, brand/500 → accent/pink 그라데이션).
  - `previously-on-loading.svg`: 사용자 제공 애니메이션 SVG(160×120, 내장 CSS keyframes 2.4s, `prefers-reduced-motion` 대응). Figma 정지 화면 SVG는 쓰지 않아 넣지 않았다.
- **Logo/Full**은 심볼 24px + 텍스트 워드마크("PREVIOUSLY" foreground, "ON" accent-foreground)라 이미지가 아니라 컴포넌트로 만든다. Figma 워드마크 글꼴은 Noto Sans KR 임시 적용 상태이므로 Pretendard로 구현한다(Figma 메모).
- **검증**: headless Chrome에서 `<img>`로 넣은 로딩 SVG를 0.3초와 1.2초에 캡처해 장면이 바뀌는 것을 확인: 성공. 화면에 연결하는 것은 컴포넌트 단계에서 한다.
- **문제**: `pnpm check`가 `logo-mark.svg`에서 `a11y/noSvgWithoutTitle` 오류로 실패했다. Biome 2.6이 `.svg` 파일도 HTML로 검사한다.
- **해결**: `biome.json`의 `files.includes`에서 `apps/extension/assets/images`를 제외했다. 이 폴더의 SVG는 Figma·사용자 제공 원본을 수정 없이 보관하는 에셋이고 `<img alt>`로 사용하므로, 접근성 텍스트는 사용하는 쪽의 `alt`가 맡는다(`<img>` 안 SVG의 `<title>`은 보조기술에 노출되지 않음). 소스 코드 규칙은 바꾸지 않았다. 재검증 `pnpm check`: 성공.

---

## Phase 02-3. 기술 문서 검토 — 2026-12-04

- **목적**: 사용자가 작성한 `docs/technical/recap-technical-specification.md`(기술 설계 초안)를 기능명세서(Figma 기준 수정분 포함)와 Figma 화면에 맞춰 검토하고, Schema·Mock Data 구현과 Chrome 개발자 모드 검증 전에 필요한 내용을 보완한다. 문서만 수정했고 코드·설정·의존성은 바꾸지 않았다.
- **대조 결과**: RecapContent 계약(5필드와 개수 제약), Highlight 6유형·아이콘, S-06/S-07 공통 컴포넌트, COMPLETE에서만 생성, 메타데이터 미전송은 기능명세서·Figma와 일치했다. 보완이 필요했던 부분은 기준 버전 표기, S-07 날짜(F-47: 저장일만), 범위 표기 규칙 부재, 수집 오류와 서버 오류의 분리(명세 오류 유형별 처리 표와 미연결), 채팅방 인식 상태 타입 부재, 저장 상태·복사 형식 부재, 서버 입력 크기(NestJS JSON body 기본 100KB)였다.
- **보완 내용** (모두 [설계 제안], 미구현): 표기 규칙([관찰]/[설계 제안]), §3 범위 표기 규칙, §4 Shared Schema 파일 구성·검증 규칙·오류 코드 13개와 S-05 액션 매핑·Extension 전용 상태·Mock Data 원칙과 케이스, §5 입력 크기 구분, §6 날짜 표시·저장 상태, §7 기록 보호 결정, §8 Chrome 개발자 모드 검증 체크리스트(P0/P1/P2, 전부 미검증). 기존 PoC 관찰 표와 원문은 수정하지 않았다.
- **함께 수정**: `docs/technical/README.md`(문서 목록), 루트 README 문서 목록·프로젝트 구조.
- **보고만 한 항목**: Figma S-02 "현재 플레이 중인 **플롯**" vs S-03 "현재 플레이 중인 **이야기**" 문구 불일치.
- **검증**: `pnpm check` 성공(Biome가 기술 문서의 Markdown 표 정렬만 바꿈, 내용 변경 없음). 문서의 화면·기능 ID를 기능명세서와 대조했다. 체크리스트 항목은 모두 미검증 상태로 기록했다.

---

## Phase 02-4. Shared Schema · 상태 타입 · Mock Data — 2026-12-04

- **목적**: 기술 문서 §4에서 정한 구조로 Shared Schema(Zod 원본, `z.infer` 타입), Extension 전용 상태 타입, Mock Data, Vitest를 구현한다. UI 마크업, 제타 연동, 서버 생성 API, Gemini, chrome.storage는 범위 밖이다.
- **Shared** (`packages/shared/src/recap/`)
  - `range.ts`: `CalendarDateSchema`(형식 + 실제 존재하는 날짜), `RequestedRangeSchema`(ALL | CUSTOM, start ≤ end, 같은 날 허용, 종료일이 KST 오늘 이후면 거부), `CoveredPeriodSchema`(ISO 시각 | null, startAt ≤ endAt, messageCount ≥ 1), `toKstDate`·`getKstToday`·`isValidCalendarDate`. 미래 판단은 Schema 선언 시점이 아니라 검증할 때마다 현재 시각으로 계산한다. KST는 일광절약시간이 없어 +9시간 고정 오프셋으로 계산한다.
  - `content.ts`: Highlight 6유형, `RecapItem`, `Highlight`(항목 1~3), `RecapContent`(narrative 2~5, highlights 0~2·유형 중복 금지, unfinishedStories 0~3). 문자열은 공백만 있으면 거부하되 값은 바꾸지 않는다(trim 안 함).
  - `message.ts`: `Paragraph`·`MessageBlock`·`RecapInputMessage`. strict object로 ID·시각·HTML·Room ID 같은 정의 외 키를 거부한다.
  - `api.ts`: `GenerateRecapRequest`(strict, 메시지 1개 이상), `GenerateRecapResponse`(content + createdAt), 오류 코드 13개, 발생 위치(COLLECTION/SERVER/CLIENT), 오류 응답 `{ code, message }`.
  - `stored.ts`: `GeneratedRecap`(UUID id, schemaVersion 1, CUSTOM이면 포함된 메시지의 KST 날짜가 선택 기간 안), `SavedRecap`(+savedAt ≥ createdAt).
  - `text.ts`: 공통 `NonBlankStringSchema`. 기존 Health export와 ESM 빌드는 유지했다.
  - Gemini용 JSON Schema는 Phase 04, DOM 수집 타입(CollectedMessage 등)은 Phase 03으로 미뤘다.
- **Extension 상태 타입** (브라우저 API·전역 상태·라우터 없음)
  - `features/room/room-context.ts`: `RoomContext`(S-01 4상태 + READY{roomId, plotTitle|null, dateSelection, firstPlayDate}).
  - `features/range/range-selection.ts`: S-02 입력(`RangeSelection`), 화면 오류 코드와 Figma 문구, `validateRangeSelection`(누락·역순·미래·최초 플레이일 이전·날짜 선택 불가).
  - `features/recap/recap-error.ts`: `RecapError{code, source}`와 오류 코드 → S-05 액션 매핑(기능명세서 오류 유형별 처리 표). CONTEXT_CHANGED는 액션 없이 작업 종료 + Toast.
  - `features/recap/recap-states.ts`: S-05 `GenerationState`, S-05 순환 문구, S-06 `SaveState`(UNAVAILABLE reason: STORAGE_FULL | PROTECTION_NOT_READY), S-03 `SavedListState`.
  - `features/navigation/screen.ts`: 화면 discriminated union(D-18). M-02·M-03은 해당 화면의 `dialog` 필드.
- **Mock** (`apps/extension/mocks/`, Figma 가상 이야기 "폐급 스파이들", 실제 대화 없음): 콘텐츠 6종(6개 Highlight 유형 모두 포함), 범위 4종 + 포함 기간, S-06 생성 결과 2종, S-03 목록 3개(Figma 카드), S-01 4상태, 화면별 상태(S-02 범위 선택·오류, S-03 목록·빈 목록·로딩·오류, S-05 진행·오류 코드 13개, S-06 전체·선택 섹션 없음·저장 중·저장 완료·저장 실패·저장 불가 2종·M-03, S-07 상세·M-02). 도메인 Mock은 모듈 로드 시 Shared Schema로 `parse`한다. 앱 코드에서 import하지 않으므로 프로덕션 번들에 들어가지 않는다.
- **Vitest**: shared와 extension에 `vitest ^4.1.2`(server와 같은 버전, lock 4.1.12) devDependency와 `test` 스크립트를 추가했다. shared 테스트 파일은 `tsconfig.build.json`에서 이미 제외되어 dist에 들어가지 않는다.
  - Extension에도 Vitest를 추가했다(요청은 shared). Mock이 Extension에 있어 Mock ↔ Schema 일치와 화면 규칙을 검증하려면 Extension에서 테스트해야 했기 때문이다. WXT 플러그인 없이 `@` alias만 설정했다.
- **검증**
  - shared 테스트 98개, extension 38개, server 5개: 성공.
  - `pnpm validate`(check → typecheck → test → build): 성공(exit 0). root `pnpm test`가 turbo로 세 패키지 테스트를 모두 실행한다.
  - 프로덕션 빌드(`.output/chrome-mv3`)에서 Mock 문자열("거짓말로 시작된 동맹", "mock-room", "폐급 스파이들") 검색: 없음(성공).
  - server에서 `@previously-on/shared` 런타임 import(30개 export): 성공. extension은 typecheck와 Vitest에서 import: 성공.
  - Biome `check:fix`는 포맷과 import 정렬만 바꿨다.
- **미검증**: Side Panel 런타임(jitless 환경)에서 Mock parse. 아직 화면에서 Mock을 쓰지 않는다. Chrome GUI 확인 없음.

---

## Phase 02-5. 마크업 1단계: 공통 뼈대 · 개발용 화면 상태 메뉴 — 2026-12-04

- **목적**: Figma 화면 구조 분석으로 정한 마크업 순서(공통 뼈대 → S-01 → RecapView(S-06·S-07) → 확인 모달 → S-03 → S-02 → S-05)의 1단계. 모든 화면이 쓰는 레이아웃·헤더·버튼과, Mock으로 화면 상태를 확인하는 개발용 메뉴를 만든다.
- **Figma 확인 (원격 Figma MCP)**: 컴포넌트 매핑(30:182), React 컴포넌트 구조(30:360), Icon map(27:205), `get_design_context`로 S-01-A(19:6), Logo/Full(25:11), S-02 AppHeader(19:121)·Footer(19:154), S-06-B(19:625), S-05-E(19:505), S-07 액션바(19:812), S-06-D 액션바(19:742), S-02-C Footer(19:282).
- **수행**
  - `components/common/panel-layout.tsx`: 헤더(고정) · 본문(스크롤) · 하단 액션(고정). 하단은 위 테두리 + 좌우 16·상하 12 여백.
  - `components/common/app-header.tsx`: `brand`(로고, S-01·02·03) / `title`(S-05) / `back`(뒤로가기 + 제목, S-06·07). 긴 제목은 말줄임. 뒤로가기는 `aria-label="뒤로가기"`.
  - `components/common/logo-full.tsx`: 심볼 SVG 24px(기존 `assets/images/logo-mark.svg`) + 텍스트 워드마크. 색은 Logo/Full 원본(PREVIOUSLY = text/primary, ON = brand/300 보라)을 따른다(사용자 확인, D-21).
  - `components/ui/button.tsx`: Figma 스펙으로 보정 — radius 10px, button/md(14px Bold), 기본 높이 44px(상하 12·좌우 16), secondary = popover 배경 + input 테두리, destructive = soft(danger/soft 배경), 비활성 = muted 배경 + tertiary 글자(투명도 대신), icon = 32px·아이콘 20px.
  - `lucide-react` 추가(첫 아이콘 사용). 아이콘 strokeWidth 1.75는 `globals.css`의 `.lucide` 규칙 한 곳에서 지정.
  - `lib/utils.ts`: tailwind-merge에 타이포그래피 토큰 등록(TROUBLESHOOTING 16).
  - `features/navigation/screen-view.tsx`: `Screen` → 화면. 화면별 헤더를 연결했고 본문은 단계마다 채운다(개발 빌드에서만 "마크업 전" 안내 표시).
  - 개발용 화면 상태 메뉴: `features/dev-tools/dev-screen-preview.tsx` + `mocks/screen-catalog.ts`. `App.tsx`가 `import.meta.env.DEV`일 때만 동적 import한다. Side Panel 위쪽 select로 S-01~S-07 Mock 상태, Button 모음, PanelLayout 확인 화면을 고르고, `?screen=S-06:full`처럼 주소로도 고를 수 있다. 서버 연결 확인(dev-tools)도 이 메뉴 안으로 옮겼다.
  - 프로덕션 시작 화면은 채팅방 인식(Phase 03) 전까지 S-01 `DETECTING` 상태다.
- **검증**
  - `pnpm validate`: 성공(extension 테스트 41개, shared 98개, server 5개).
  - 프로덕션 빌드에서 개발 메뉴·Mock·서버 확인 문자열 검색: 없음(성공).
  - headless Chrome(CDP, 360×720, WXT dev 서버)에서 Figma와 비교: 로고 헤더 높이 49px·뒤로가기 헤더 57px(Figma 프레임과 같음), 버튼 높이 44px·radius 10px·font-weight 700, 아이콘 stroke 1.75, 긴 본문에서 문서 높이 = 뷰포트(본문만 스크롤)·헤더/하단 고정, 긴 제목 말줄임: 성공.
  - 실제 Chrome Side Panel 화면: 성공(2026-12-05 사용자가 개발용 Chrome에서 확인, Phase 02-12).

---

## Phase 02-6. 마크업 2단계: S-01 서비스 진입 — 2026-12-04

- **Figma 확인 (원격 Figma MCP)**: S-01-A~D(19:6, 19:29, 19:46, 19:66), S-01 공통 진입 정책 노트(19:89), Loading/StoryWeave(25:21), Icon placeholder(25:43), Icon map(27:205).
- **수행**
  - `components/common/status-view.tsx`: 아이콘 원(64px, popover 배경, 아이콘 28px) 또는 일러스트 + 제목(title/md) + 설명(body/sm, `\n` 줄바꿈 유지) + 액션. 좌우 32·상하 20 여백, 간격 16, 세로 가운데 정렬. `live`면 `role="status"`. Figma의 EntryStatusView와 StatusView가 같은 구조라 하나로 만들었고, S-03 빈 상태·조회 실패와 S-05 오류에서 재사용한다.
  - `components/common/story-weave-loader.tsx`: `previously-on-loading.svg`를 `<img>`로 표시(원본 4:3, S-01-C는 120×90). 문구가 상태를 설명하므로 장식 이미지(`alt=""`).
  - `features/entry/entry-status-view.tsx`: RoomContext → S-01-A~D 문구·아이콘(Globe, MessagesSquare, SearchX)·액션. 제타로 이동하기는 새 탭 링크(`https://zeta-ai.io/ko`, 기술 문서 PoC 관찰 주소, F-03). 다시 시도하기는 `retryRoomDetection` 동작으로 넘긴다(실제 재인식은 Phase 03).
  - `ScreenView`에 `ScreenActions`(back, retryRoomDetection)를 추가했다. 개발 메뉴와 프로덕션 App은 지금은 빈 동작을 넘긴다.
- **검증**
  - `pnpm validate`: 성공. 프로덕션 빌드에 개발 메뉴·Mock 문자열 없음, S-01 문구는 포함: 성공.
  - headless Chrome(CDP, 360×720)에서 S-01 4상태를 Figma와 비교: 좌우 32px·간격 16px, 아이콘 원 64px, 제목 17px/700, 버튼 높이 44px, 로더 120×90과 애니메이션 동작, S-01-C `role="status"`, 제타 링크 주소: 성공.
  - 실제 Chrome Side Panel 화면, 제타로 이동하기 새 탭 열림: 성공(2026-12-05 사용자가 개발용 Chrome에서 확인, Phase 02-12).
- **상태 아이콘 색** (사용자 확정): Figma에 상태 아이콘 색이 지정되어 있지 않아(lucide placeholder만 있음) placeholder 점 색에 가까운 brand/300(`accent-foreground`)을 제안했고, 사용자가 그대로 쓰기로 했다. `StatusView` 한 곳에서 지정한다.

## Phase 02-7. 마크업 3단계: 지난 이야기 감상 S-06 · S-07 — 2026-12-04

- **Figma 확인 (원격 Figma MCP)**: S-06-A~D, S-07-A와 화면별 노트(아이콘 매핑, shadcn 매핑, 저장 상태 문구).
- **shadcn 추가** (`pnpm dlx shadcn@4.24.0 add alert card sonner`): 생성기가 `cn` npm 패키지와 `next-themes`를 함께 설치하고 import를 `"cn"`으로 만들어 둘 다 제거하고 `@/lib/utils`로 바꿨다. sonner는 테마 전환이 없으므로 `useTheme` 없이 `theme="dark"`로 다시 작성했다.
- **수행**
  - `components/ui/card.tsx`: Figma Card(bg/surface, border/subtle, radius 14px, 안쪽 16px)로 기본 스타일을 바꿨다(shadcn 기본 ring·rounded-xl 제거).
  - `components/ui/alert.tsx`: `warning` variant 추가(S-06-D 배너: warning/soft 배경, 제목 body/md-strong, 설명 caption muted).
  - `components/ui/sonner.tsx` + `lib/toast.tsx`: 하단 액션 영역 위(bottom 82px) 가운데 Toast, 체크 아이콘 + 문구(Figma S-06-B), 3초 뒤 자동으로 사라짐(사용자 확정, 기본 4초에서 변경). `App`에 `<Toaster />`를 둔다.
  - `features/recap/recap-format.ts`: 범위 표기(D-21 통일안) — CUSTOM `YYYY.MM.DD — MM.DD`(연도가 다르면 양쪽 연도), 하루 `YYYY.MM.DD 하루의 이야기`, ALL `처음부터 YYYY.MM.DD까지` / 종료 날짜 미확인 `처음부터 생성 시점까지`, 생성 진행 중 `처음부터 지금까지`. 날짜는 KST. 테스트 8개.
  - `features/recap/recap-content.tsx`: S-06·S-07 공통 `RecapContentView`(에피소드 헤더 → 한눈에 보기 → 줄거리 → 맞춤형 콘텐츠 0~2 → 아직 끝나지 않은 이야기). 메타 날짜는 S-06 "N월 N일 생성", S-07 "N월 N일 저장"(F-47). 빈 배열 섹션은 렌더링하지 않는다(S-06-C). 문자열은 React 평문 렌더링.
  - `features/recap/highlight-icons.ts`: 맞춤형 콘텐츠 유형 → Lucide 아이콘(S-06-A 노트: Users·Swords·Search·Globe2·Map·Star). `Map`은 전역 이름과 겹쳐 `MapIcon`으로 import.
  - `features/recap/recap-action-bar.tsx`: S-06 저장 상태별 버튼(저장하기 / 저장 중 / 보러 가기 / 저장 다시 시도 / 저장할 수 없음) + 복사하기, S-07 복사하기 + 삭제하기.
  - `features/recap/save-unavailable-banner.tsx`, `recap-messages.ts`: S-06-D 헤더 아래 고정 배너(STORAGE_FULL·PROTECTION_NOT_READY)와 Toast 문구 상수.
  - `ScreenActions`에 saveRecap·viewSavedRecaps·copyRecap·requestDelete 추가, RESULT·SAVED_DETAIL 연결. 개발 메뉴는 저장·복사 시 실제 문구로 Toast만 띄운다(화면 전환·저장·복사 동작은 Phase 05).
  - Mock: S-06 `longText`(긴 제목·긴 본문·최대 개수·하루 범위) 화면 상태 추가.
- **검증**
  - `pnpm validate`: 성공(shared 98, server 5, extension 49 테스트). 프로덕션 빌드에 개발 메뉴·Mock 문자열 없음: 성공.
  - headless Chrome(CDP, 360×720)에서 S-06 full / noOptionalContent / longText / saving / saved / storageFull / protectionNotReady, S-07 detail을 Figma와 비교: 본문 좌우 20·상하 24·섹션 간격 32, Card 패딩 16·radius 14, 인용 왼쪽 3px 선, 섹션 제목 15px/700, 하단 버튼 2개 고정, 배너 헤더 아래 고정, 복사 Toast 위치, 긴 텍스트 가로 넘침 없음: 성공. Toast가 2.5초에는 보이고 3.5초에는 사라짐: 성공.
  - 실제 Chrome Side Panel 화면: 성공(2026-12-05 사용자가 개발용 Chrome에서 확인, Phase 02-12).
- **Figma에 없어 임시로 정한 것 (사용자 확인 필요)**: 복사 Toast 문구, "저장 중" 버튼 모양(비활성 + 회전 아이콘), 섹션 제목 아이콘 색(brand/300).
- **기록 보호 조건 제외** (사용자 확정, DECISIONS D-22): 과제 범위에서 기록 보호 조건으로 저장을 막지 않기로 했다. `PROTECTION_NOT_READY` 저장 불가 사유·배너 문구·Mock 화면을 제거하고, CLAUDE.md Product Rules, README, 기능명세서 F-11(조건 삭제)·F-48a(제외 처리), 기술 문서 §7, DECISIONS D-11·D-16·D-19·D-20 관련 문장을 고쳤다.

## Phase 02-8. 마크업 4단계: 확인 모달 M-02 · M-03 — 2026-12-04

- **Figma 확인 (원격 Figma MCP)**: M-02(19:836)·M-03(19:863) 모달과 노트(19:852, 19:879).
- **shadcn 추가** (`pnpm dlx shadcn@4.24.0 add alert-dialog`): 생성기가 기존 `button.tsx` 덮어쓰기를 물어 "no"로 답했다(Button 보정 유지). 이번에도 `cn` npm 패키지가 추가되어 제거하고 import를 `@/lib/utils`로 바꿨다.
- **수행**
  - `components/ui/alert-dialog.tsx`: Figma 기준으로 보정 — Overlay overlay/dim(64% 검정, 블러 없음), Content bg/elevated·border/subtle·radius/xl(20px)·안쪽 20px·간격 12px, 패널 좌우 20px 여백(최대 너비 `max-w-sm`), 제목 title/md·설명 body/sm 가운데 정렬, 버튼 2개 같은 너비. 쓰지 않는 Trigger·Header·Media·Action과 애니메이션 클래스(tw-animate-css 미설치, Figma 정의 없음)는 뺐다.
  - `components/common/confirm-dialog.tsx`: M-02·M-03 공통 확인 모달. 취소·ESC·바깥 클릭 = 취소(Figma M-03 노트), 처음 포커스는 취소 버튼, 확인 버튼은 destructive. 확인 버튼은 Radix Action(자동 닫힘)이 아닌 일반 버튼이라 확인 뒤 취소 처리가 함께 불리지 않는다. AlertDialog는 바깥 클릭으로 닫히지 않아 Overlay 클릭을 취소로 연결했다. 닫힐 때 포커스를 연 버튼으로 돌려준다(TROUBLESHOOTING 17).
  - `recap-messages.ts`: 모달 문구(Figma)와 삭제 Toast "지난 이야기를 삭제했어요."(M-02 노트).
  - `ScreenActions`에 closeDialog·confirmDelete·confirmUnsavedExit 추가, RESULT(M-03)·SAVED_DETAIL(M-02)에 연결.
  - 개발 메뉴: Mock 화면의 모달 열림을 덮어써서 삭제하기 → M-02, 미저장 S-06 뒤로가기 → M-03, 취소·ESC·바깥 클릭 → 닫힘, M-02 삭제하기 → 닫힘 + Toast를 직접 확인할 수 있다. 실제 화면 전환·삭제는 Phase 05.
- **검증**
  - `pnpm validate`: 성공(shared 98, server 5, extension 49 테스트). 프로덕션 빌드에 개발 메뉴·Mock 문자열 없음: 성공.
  - headless Chrome(CDP, 360×720)에서 M-02·M-03을 Figma와 비교: 모달 너비 320px(좌우 20px), radius 20px, 안쪽 20px, 간격 12px, Overlay `rgba(0,0,0,0.64)`, 문구·버튼: 성공.
  - 상호작용: `role="alertdialog"`·`aria-labelledby`·`aria-describedby` 연결, 처음 포커스 취소, Tab 포커스 가둠, ESC·바깥 클릭·취소로 닫힘, 닫힌 뒤 삭제하기 버튼으로 포커스 복귀, M-02 확인 시 삭제 Toast, 미저장 S-06 뒤로가기 → M-03 / 저장 완료 S-06 뒤로가기 → 모달 없음: 성공.
  - 실제 Chrome Side Panel 화면: 성공(2026-12-05 사용자가 개발용 Chrome에서 확인, Phase 02-12).
- **Phase 05로 넘긴 것 (M-02 노트)**: 삭제 처리 중 중복 실행 방지, 삭제 실패 시 기존 기록 유지 + 오류 안내(문구 Figma에 없음), 마지막 기록 삭제 시 S-03 Empty.

## Phase 02-9. 마크업 5단계: 메인 공통 + S-03 저장한 이야기 — 2026-12-04

- **Figma 확인 (원격 Figma MCP)**: S-02-A(19:120, 공통 영역만), S-03-A~D(19:309, 19:361, 19:394, 19:425)와 노트.
- **shadcn 추가** (`pnpm dlx shadcn@4.24.0 add tabs skeleton`): 이번에도 `cn` npm 패키지가 추가되어 제거하고 import를 `@/lib/utils`로 바꿨다.
- **수행**
  - `components/ui/tabs.tsx`: Figma 밑줄형 탭 한 가지로 다시 작성(아래 border/subtle, 위아래 10px, 비활성 body/md text/tertiary, 활성 body/md-strong + brand 2px 밑줄). 쓰지 않는 variant·세로 방향·dark 보정 클래스는 뺐다.
  - `components/ui/skeleton.tsx`: bg/muted, radius/sm. 움직임 줄이기 설정이면 깜박이지 않음(`motion-safe:animate-pulse`), 보조기술에서 숨김.
  - `features/home/home-layout.tsx`: S-02·S-03 공통 화면 — 로고 헤더, 현재 플레이 중인 플롯 카드(제목 없으면 '현재 채팅방'), 탭(만들기 / 저장한 이야기 N), 탭 본문, 하단 액션 자리. 본문 좌우 16·상하 20·간격 16. 탭 전환은 화면 전환(S-02 ↔ S-03)으로 처리한다.
  - `features/saved/saved-recap-card.tsx`: 카드 전체가 S-07로 가는 버튼. 범위(caption-strong 보라) → 제목(title/sm) → 소개(한눈에 보기, 2줄 말줄임) → "N월 N일 저장" + ChevronRight. 에피소드 번호 없음(S-03-A 노트).
  - `features/saved/saved-recap-list-view.tsx`: 목록(저장한 이야기 N개) / 빈 상태(BookmarkPlus, 지난 이야기 만들기 → S-02) / 조회 실패(CloudOff, 다시 시도하기) / 불러오는 중(문구 `role="status"` + Skeleton 카드 3개). 빈 상태·실패는 S-01과 같은 `StatusView`를 쓴다.
  - 탭 숫자: 저장한 이야기가 1개 이상일 때만 붙인다(Figma S-03-B 빈 상태는 숫자 없음). S-02 화면 상태(`HOME_CREATE`)에 `savedCount`를 추가했다. S-03은 목록을 불러온 경우에만 개수를 안다.
  - `ScreenActions`에 selectHomeTab·openSavedRecap·retryLoadSavedRecaps 추가. 개발 메뉴는 탭 → S-02:all / S-03:list, 카드 → S-07:detail Mock으로 바꿔 보여 준다. S-02 본문은 6단계에서 만든다.
- **검증**
  - `pnpm validate`: 성공(shared 98, server 5, extension 49 테스트). 프로덕션 빌드에 개발 메뉴·Mock 문자열 없음: 성공.
  - headless Chrome(CDP, 360×720)에서 S-03-A~D와 S-02 공통 영역을 Figma와 비교: 본문 여백·간격, 현재 플롯 카드(안쪽 12·16), 탭 높이 44px·밑줄 2px brand·활성/비활성 글꼴, 카드(안쪽 16, radius 14), 빈 상태·실패 아이콘과 문구, Skeleton 카드: 성공.
  - 상호작용: 탭 `role="tab"`·`aria-selected`, 마우스 클릭과 좌우 화살표로 S-02 ↔ S-03 전환, 전환 후에도 탭에 포커스 유지, 카드 클릭 → S-07: 성공.
  - 실제 Chrome Side Panel 화면: 성공(2026-12-05 사용자가 개발용 Chrome에서 확인, Phase 02-12).
- **Figma 안에서 서로 다른 부분 (보고)**
  - 현재 플롯 카드 라벨이 S-02 "현재 플레이 중인 **플롯**", S-03 "현재 플레이 중인 **이야기**"로 다르다. 공통 컴포넌트라 기능명세서 F-09("현재 플레이 중인 플롯")와 S-02를 따라 "플롯"으로 통일했다(사용자 확인 필요).
  - S-03-C(조회 실패)의 탭이 "저장한 이야기 3"이다. 목록을 못 불러오면 개수를 알 수 없어 숫자 없이 표시했다.
  - S-03-D Skeleton 두 번째 카드의 가운데 막대만 높이가 14px(나머지 10px)라 10px로 맞췄다.
- **버튼 커서** (사용자 요청): Tailwind v4는 버튼 기본 커서가 화살표라, `globals.css` base 레이어에 비활성이 아닌 `button`·`[role="button"]`은 손가락 커서로 지정했다(shadcn v4 안내). 카드·탭·일반 버튼·모달 버튼은 pointer, 비활성 버튼(저장할 수 없음·저장 중)은 default인 것을 headless Chrome에서 확인했다.
- **미정 (Figma에 없음)**: 카드 마우스 오버 모양(테두리를 input 색으로 약간 밝게), 많아지면 추가 불러오기(S-03-A 노트, 방식 미정 → Phase 05에서 저장 개수 기준으로 결정).

## Phase 02-10. 마크업 6단계: S-02 지난 이야기 만들기 — 2026-12-05

- **shadcn 추가** (`pnpm dlx shadcn@4.24.0 add radio-group popover calendar`): 이번에도 추가된 `cn` 패키지와, 쓰지 않는 `date-fns` 직접 의존성을 제거했다. `react-day-picker`(10.0.2)는 남겼다.
- **수행**
  - `components/ui/radio-group.tsx`: 생성 코드가 Radix에 없는 `data-checked`를 써서 `data-[state=checked]`로 다시 작성(18px, border/strong 1.5px, 선택 시 brand 테두리 + 8px 점).
  - `components/ui/popover.tsx`, `components/ui/calendar.tsx`: 한 날짜 선택만 쓰도록 줄였다. 내부 컴포넌트는 모듈 수준(Biome `noComponentHookFactories`). 선택 brand, 오늘 bg/muted, 비활성·바깥 날짜 text/tertiary.
  - `features/range/range-selection-form.tsx`: 안내 문구 + RadioGroup 카드 2개(처음부터 지금까지 / 직접 날짜 선택). 선택 카드는 brand 1.5px 테두리 + brand/soft 배경. 직접 날짜 선택이면 카드 안에 시작일 ~ 종료일과 오류 문구(`role="alert"`)를 펼친다. 날짜 정보를 확인할 수 없으면 직접 날짜 선택을 비활성화하고 이유를 보인다.
  - `features/range/date-range-field.tsx`: 시작일 ~ 종료일 두 칸(Figma DateInput)은 그대로 두고, 어느 칸을 눌러도 **기간 달력 하나**가 열린다(사용자 요청: 처음에는 칸마다 따로 달력을 열어 날짜를 따로 골라야 했다). 첫 클릭은 시작일, 두 번째 클릭은 종료일이 되며 고른 날짜는 바로 위 칸에 보이고, 종료일을 고르면 달력이 닫힌다. 시작일보다 이른 날을 누르면 시작일을 바꾸고, 같은 날을 두 번 누르면 하루 범위, 기간이 완성된 뒤 누르면 새로 시작한다(`range-selection-pick.ts` + 테스트 5개). 오늘 이후와 최초 플레이일 이전은 고를 수 없다. 오류면 danger 1.5px 테두리 + `aria-invalid`·`aria-describedby`. 닫히면 연 칸으로 포커스를 돌려준다.
  - 달력 모양: 시작·종료일 brand, 사이 날짜 brand/soft 띠, 오늘 bg/muted.
  - `features/range/range-selection-display.ts`(+ 테스트 8개): 검증 결과를 화면 문구·빨간 테두리 대상으로 바꾼다. 아직 고르지 않은 날짜는 오류로 보지 않고("시작일/종료일을 선택해 주세요" 문구 없음, 버튼만 비활성 — 사용자 결정), 첫 오류 하나만 보이며, 종료일 < 시작일이면 두 칸 모두 표시. 수집 결과 오류(NO_MESSAGES_IN_RANGE)는 입력이 올바를 때만, 테두리 없이 보인다.
  - `features/range/generate-action.tsx`: 하단 고정 "지난 이야기 만들기"(유효한 범위일 때만 활성) + Gemini 전달 안내(F-16 Figma 문구).
  - `ScreenActions`에 changeRangeSelection·startGeneration 추가. 개발 메뉴는 범위 변경을 화면 상태에 반영하고, 만들기 → S-05:inProgressAll Mock으로 보여 준다.
  - `mocks/screen-states.ts`: futureDate 종료일을 2099-01-01로 바꿨다. 개발 메뉴는 실제 오늘(KST)로 검증해 날짜가 지나면 미래가 아니게 되기 때문이다.
- **검증**
  - `pnpm validate`: 성공(shared 98, server 5, extension 57 테스트). 프로덕션 빌드에 개발 메뉴·Mock 문자열 없음: 성공. 달력 locale은 ko만 포함됨을 확인했다.
  - headless Chrome(CDP, 360×720)에서 S-02 all·customEmpty·customValid·endBeforeStart·futureDate·beforeFirstPlay·dateUnavailable·noMessagesInRange와 열린 달력을 Figma S-02-A~C와 비교: 성공. 1.5px 테두리는 Chrome 계산값이 1px로 나온다(브라우저 반올림, 인라인 1.5px 요소도 같음). Figma 값을 유지했다.
  - 상호작용: 마우스·화살표 키로 범위 전환, 직접 날짜 선택 전환 시 날짜 초기화, 기간 달력에서 마우스(1일 → 4일)·키보드(화살표 + Enter)로 시작일·종료일 선택, 첫 클릭 후 시작일 칸 표시와 문구 없음, 종료일 선택 후 달력 닫힘과 포커스 복귀, ESC 닫기, 두 날짜를 고르면 버튼 활성, 만들기 → S-05: 성공. 키보드 포커스 문제는 TROUBLESHOOTING 18.
  - 실제 Chrome Side Panel 화면: 성공(2026-12-05 사용자가 개발용 Chrome에서 확인, Phase 02-12).
- **참고**: 프로덕션 sidepanel 청크가 610kB가 되어 Vite 500kB 경고가 나온다(react-day-picker·날짜 계산 포함). 로컬 확장 프로그램이라 로딩 영향은 작아 그대로 두었다.
- **미정·Figma에 없음 (사용자 확인 필요)**
  - 열린 달력 Popover 시안이 없어 프로젝트 토큰으로 맞췄다.
  - 빈 날짜 칸 문구 '날짜 선택', 직접 날짜 선택 비활성 카드 모양과 설명 문구.
  - Figma는 칸마다 DateInput(Popover + Calendar)이지만, 사용자 요청으로 두 칸이 기간 달력 하나를 함께 쓴다. 두 칸 모양은 Figma 그대로다.
  - S-02-A 노트의 "기록 보호 조건 충족 시에만 개수 표시"는 D-22로 대체되었다.

## Phase 02-11. 마크업 7단계: S-05 생성 진행 — 2026-12-05

- **Figma 확인 (원격 Figma MCP)**: S-05-A(19:465)·S-05-E(19:505) 디자인 컨텍스트와 노트(19:484, 19:523).
- **수행**
  - `features/generation/generation-progress-view.tsx`: S-05-A 본문 — 범위 배지(brand/soft, caption-strong) → 로딩 일러스트(StoryWeave 200×150) → 순환 문구(title/md, 3초 간격, 반복) → 자동 스크롤 안내 박스(생성 중 내내 고정). 본문 좌우 24·상하 20·간격 14. 진행률·예상 시간·단계 표시는 없다. 보조기술에는 3초마다 바뀌는 문구 대신 고정 안내("지난 이야기를 만들고 있어요.", `role="status"`)를 한 번 읽힌다.
  - 범위 배지는 D-21에 따라 `2026.11.25 — 12.01` / `처음부터 지금까지` 표기(Figma의 `~` 표기는 따르지 않음).
  - `features/generation/generation-error-view.tsx`: S-05-E — StatusView + TriangleAlert, 오류 코드별 제목·설명, 하단에 코드별 액션만(첫 액션이 주 버튼). 채팅방 변경(CONTEXT_CHANGED)은 실제로는 Toast로 끝나지만 화면에 오면 갇히지 않게 돌아가기를 둔다.
  - `features/generation/generation-messages.ts`: 오류 문구 13개, 액션 이름(다시 시도·범위 다시 선택·돌아가기), 취소·채팅방 변경 Toast, 자동 스크롤 안내.
  - `rangeSelectionFromRequestedRange`(+ 테스트): S-05 → S-02로 돌아갈 때 기존 범위 유지(F-31, F-36).
  - `ScreenActions`에 cancelGeneration·retryGeneration·reselectRange·leaveGeneration 추가. 개발 메뉴: 만들기 → 고른 범위로 S-05, 만들기 취소 → 범위를 유지한 S-02 + Toast, 범위 다시 선택 → 범위 유지(선택 기간에 대화 없음이면 S-02 오류 문구 포함), 다시 시도 → 같은 범위로 S-05, 돌아가기 → S-02. 생성 완료 → S-06 자동 이동은 Phase 05에서 연결한다.
  - 마크업 전 안내(`NotImplemented`)를 지웠다. 모든 화면 마크업이 끝났다.
- **검증**
  - `pnpm validate`: 성공(extension 63 테스트). 프로덕션 빌드에 개발 메뉴·Mock 문자열 없음: 성공.
  - headless Chrome(CDP, 360×720)에서 S-05-A, S-05-E(수집 불완전·전체 대화 없음·시간 초과)를 Figma와 비교: 성공.
  - 상호작용: 순환 문구 3초 간격 반복, 만들기 취소 → S-02 범위 유지 + Toast, 다시 만들기, 범위 다시 선택, 다시 시도, 돌아가기: 성공.
  - 실제 Chrome Side Panel 화면: 성공(2026-12-05 사용자가 개발용 Chrome에서 확인, Phase 02-12).
- **Figma에 없던 부분 (2026-12-05 사용자 확인 → DECISIONS D-23)**
  - 오류 문구는 Figma에 "대화 수집 불완전" 하나만 있어 나머지 12개 오류 제목·설명을 새로 썼다.
  - 만들기 취소 Toast("지난 이야기 만들기를 취소했어요.")와 채팅방 변경 Toast("채팅방이 바뀌어 지난 이야기 만들기를 멈췄어요.") 문구.
  - 액션이 하나뿐인 오류(범위 다시 선택만, 돌아가기만)는 그 버튼을 주 버튼(보라)으로 두었다.

## Phase 02-12. 개발용 Chrome Side Panel 확인 — 2026-12-05

- **검증**: 사용자가 `pnpm dev`의 개발용 Chrome에서 툴바 아이콘으로 Side Panel을 열고, DEV 화면 메뉴로 마크업 1~7단계 화면(S-01 ~ S-07, M-02, M-03)과 상호작용을 확인했다: 성공(사용자 보고).
- **범위**: Mock 데이터로 본 화면 모양과 동작이다. 실제 제타 채팅방 인식·대화 수집·Gemini 생성·chrome.storage 저장은 아직 없다(Phase 03~05). 배포용 빌드의 Side Panel은 따로 확인하지 않았다.

## Phase 03-0. 자동 스크롤 정책 결정과 DOM 구조 확인 — 2026-12-05

- **정책**: 제타 이용약관·운영정책 원문에 접근하지 못했다(`/ko/terms`, `/terms`, `/ko/policy` 404). 사용자 결정으로 과제 범위에서는 기술적으로 가능하면 자동 스크롤 수집을 구현·활성화한다(DECISIONS D-24). CLAUDE.md와 기술 문서 §7·§8을 함께 고쳤다.
- **DOM 구조 확인**: 사용자가 본인 테스트 방에서 DevTools 콘솔로 구조만 확인했다(본문 미출력). 결과는 기술 문서 §2 "사용자 콘솔 구조 확인" 표에 정리했다.
  - 채팅 iframe `frame.pingpong.ai/v1/index.html#run&host&locale`, `warm.html` 별도
  - 스크롤 영역이 `flex-col-reverse`라 위로 갈수록 `scrollTop`이 음수
  - 코드 스크롤로 과거 메시지가 불러와지고, 10회·5초에 31개를 빈 번호 없이 수집, 맨 위 `first-guide`
  - 사용자 메시지는 `.chat`에 `p` 없이 텍스트, 리롤은 `.swiper-slide-active`, 플롯 제목은 iframe 안 `span.title16`
  - ID 기반 시각이 실제 대화 시각과 맞음(사용자 확인)

## Phase 03-1. Manifest · Content Script · 프레임 통신 — 2026-12-05

- **수행**
  - `wxt.config.ts`: host_permissions에 `https://zeta-ai.io/*`, `https://frame.pingpong.ai/*` 추가. 그 밖의 권한은 추가하지 않았다.
  - `entrypoints/zeta-page.content.ts`(제타 top): 경로와 채팅 iframe run 값만 응답, SPA 경로 변경 알림. 스타일 주입 없음.
  - `entrypoints/chat-frame.content.ts`(채팅 iframe, `allFrames`): 채팅 프레임 찾기 응답. 개발 빌드에서만 Port PING/PONG.
  - `features/zeta/messages.ts`(메시지 Zod 계약), `zeta-frame.ts`(+ 테스트: 채팅 iframe 주소·run 값), `frame-client.ts`(Side Panel: 현재 탭, 페이지 정보, 채팅 프레임 찾기).
  - 개발 메뉴에 "제타 연결 확인 (03-1)" 추가: 현재 탭·페이지·채팅 프레임 정보와 Port 25초 테스트.
  - 통신 구조를 Service Worker 없이 Side Panel ↔ 프레임 직접으로 정했다(DECISIONS D-25).
- **검증**
  - `pnpm validate`: 성공(extension 65 테스트).
  - 배포 빌드 Manifest: 권한 `sidePanel`, host 3개(제타 2 + API), content script 2개(채팅 iframe은 `all_frames`): 성공. 배포 번들에 PING/PONG·개발 메뉴 없음: 성공.
  - 실제 제타(개발용 Chrome, 사용자 확인): 채팅방 탭에서 페이지 경로·채팅 iframe run 1개, 채팅 프레임 1개(frameId 40, 행 15개, run 일치, documentId 있음), Port 25초 PING/PONG 24/24: 성공.
  - 제타가 아닌 탭: 페이지 응답 없음, 채팅 프레임 0개: 성공. 다만 개발 빌드는 WXT가 `tabs` 권한을 자동으로 넣어 다른 사이트 URL도 보였다. 배포 빌드에서는 보이지 않으므로, 인식 로직은 URL 유무가 아니라 "제타 주소인지"로 판단한다.

## Phase 03-2. 채팅방 인식 → S-01 · S-02 진입 연결 — 2026-12-05

- **수행**
  - `features/zeta/zeta-url.ts`(+ 테스트): 탭 URL → NOT_ZETA / NOT_IN_ROOM / ROOM(roomId). URL이 없거나 제타 주소가 아니면 NOT_ZETA(배포 빌드는 다른 사이트 URL이 보이지 않음).
  - `features/zeta/collect/message-id.ts`(+ 테스트): `data-key` 해석, ID 규칙 시각 복원과 범위 검증(2022년 이전·하루 넘는 미래는 UNAVAILABLE). 콘솔 확인값으로 테스트.
  - `features/zeta/frame-room-info.ts`(+ 테스트): 채팅 iframe 안에서 플롯 제목(`span.title16`), 보이는 메시지 수·시각 복원 여부, 맨 처음 안내 여부만 읽는다(본문 미사용). `toReadyRoom`: 보이는 메시지 시각을 모두 복원하면 날짜 선택 가능, 맨 처음 안내가 보일 때만 최초 플레이일.
  - `features/zeta/room-detection.ts`: 탭 → 페이지 정보 → 채팅 프레임(run 일치, 보이는 프레임, 최대 3번 재시도) → 인식 정보 → RoomContext + 통신할 프레임(`RoomConnection`).
  - `hooks/use-active-room.ts`: 이 창의 현재 탭을 따라 탭 전환·주소 변경·로딩 완료·SPA 경로 변경 때 다시 인식. 늦게 끝난 이전 인식은 버리고, 같은 채팅방 재확인은 로딩 화면 없이 갱신.
  - `features/navigation/live-app.tsx`: 실제 앱. 인식 결과로 S-01(4가지)·S-02를 보여 주고, 범위 선택은 채팅방이 바뀌면 처음 값으로. 만들기·저장한 이야기 탭은 Phase 05에서 연결(지금은 눌러도 동작 없음). 저장 개수는 아직 몰라 탭에 숫자 없음.
  - 배포 빌드는 `LiveApp`을, 개발 빌드는 DEV 메뉴의 "실제 앱 (채팅방 인식)"(기본 선택)을 보여 준다. 공통 미연결 동작은 `pending-actions.ts`로 옮겼다.
- **최초 플레이일 (Mock과 다른 점)**: 인식 단계에서는 스크롤하지 않으므로, 채팅창이 맨 위까지 올라가 있지 않으면 최초 플레이일을 모른다(달력 최소값 없음).
- **최초 플레이일 재인식 보완**: 사용자 확인에서 짧은 방(처음부터 안내가 보임)은 최초 플레이일 이전이 막혔다. 긴 방은 맨 위까지 스크롤해도 막히지 않았다. 원인은 스크롤과 같은 탭 다시 누르기가 재인식 계기가 아니었던 것이다.
  - 채팅 iframe이 MutationObserver(500ms 간격)로 맨 처음 안내가 새로 나타나거나 플롯 제목이 바뀌면 `FRAME_ROOM_INFO_CHANGED`를 보낸다. 패널은 로딩 화면 없이 다시 인식한다. 안내 존재와 제목만 확인하고 본문은 읽지 않는다.
  - 같은 채팅방을 다시 인식할 때는 이미 알아낸 최초 플레이일을 유지한다(`keepKnownFirstPlayDate`). 다시 아래로 스크롤해도 최소 날짜가 풀리지 않는다. 패널을 다시 열면 기억이 사라진다(저장하지 않음).
- **검증**
  - `pnpm validate`: 성공(extension 75 테스트). 배포 번들에 개발 메뉴 없음: 성공.
  - 실제 제타에서 상태별 화면·플롯 제목: 성공(사용자 확인, 주찬영·폐급 스파이들). 처음부터 안내가 보이는 방의 최초 플레이일: 성공.
  - 긴 방에서 맨 위까지 스크롤한 뒤 최초 플레이일 반영·유지, 탭/채팅방 전환: 성공(보완 후 사용자 확인, 2026-12-05).

## Phase 03-3. 메시지 파서 (DOM → 구조) — 2026-12-05

- **수행**
  - `features/zeta/collect/parse-message.ts`(+ 테스트 11개): 메시지 행 → `ParsedMessageRow { messageId, observedIndex, time, blocks, hasUnparsedContent }`. 수집기가 순서를 붙이면 `CollectedMessage`. `blocks`는 shared `MessageBlock`을 그대로 쓴다.
    - 말풍선(`.chat`) 하나가 블록 하나다. 캐릭터는 `p > em`만 있으면 ACTION, 일반 `p`는 DIALOGUE, 섞이면 MIXED.
    - 사용자(`.ml-auto` 줄): `.chat`에 텍스트가 바로 있다. 줄마다 문단을 만들고, 지문·대사 근거가 없어 종류는 UNKNOWN이다.
    - 화자: 말풍선에서 위로 올라가며 처음 만나는 `span.caption1`을 쓴다. 리롤 메시지 아래 버튼 줄에도 `caption1`(모델명)이 있어 행 전체에서 찾지 않는다(콘솔 C 구조에서 발견).
    - 리롤: `.swiper`가 있으면 `.swiper-slide-active`만 읽는다. 못 찾으면 본문을 비우고 `hasUnparsedContent`.
    - `data-index`가 비어 있으면 `Number('') = 0`이 되는 문제를 테스트가 잡아, 숫자 형식부터 확인하게 했다.
  - **내레이션 판별 추가(사용자 콘솔 확인 후)**: 사용자 화면의 플롯 도입부에 아바타 없는 ≡ 내레이션 말풍선이 있었다. 처음 확인 코드 두 번은 해당 행이 가상 스크롤로 그려져 있지 않아 찾지 못했고("한 행에 말풍선 여러 개", "도입부는 다른 키" 추정은 둘 다 틀림), 맨 위에서 행별 개수를 세어 확인했다: 일반 `message-` 행, 말풍선 1·이름표 0·아바타 0. 이름표도 아바타도 없으면 NARRATION(일반 문단은 UNKNOWN), 아바타만 있으면 UNKNOWN으로 정했다.
  - `happy-dom` devDependency 추가, 파서 테스트만 happy-dom 환경(DECISIONS D-26). fixture는 가상 HTML만 쓴다.
  - 개발 빌드 전용 확인: 개발 메뉴 "제타 연결 확인 · 파서"에서 채팅 프레임별 "보이는 메시지 파싱 (03-3)". 지금 그려진 행의 역할·화자·문단 종류·본문 앞 40자·시각(KST)과 요약(역할·문단 종류 개수, 읽지 못한 행 수)을 보여 준다. 결과는 패널 메모리에만 둔다. 채팅 프레임은 개발 빌드에서만 이 요청에 답한다.
- **검증**
  - `pnpm validate`: 성공(extension 86 테스트).
  - 배포 번들: 파서 코드(`swiper-slide-active` 등) 없음(개발 확인 경로만 쓰므로 제거됨): 성공. 메시지 계약 Schema의 요청 이름 문자열만 남고, 배포 빌드 채팅 프레임은 답하지 않는다.
  - 실제 제타(사용자 확인, 플롯 도입부 위치 16행): 시각 복원 16/16, 읽지 못한 부분 0, 내레이션 1·캐릭터 9·사용자 6. 내레이션이 NARRATION·화자 없음, 오예원·주찬영 캐릭터 화자와 지문/대사 구분이 화면과 일치: 성공.
  - 사용자 메시지 6개: 맨 텍스트는 UNKNOWN 한 문단, 기울임과 말이 한 줄에 있으면 쪼개지지 않고 MIXED 한 문단(2개): 성공(사용자 확인).
  - 리롤 메시지: 미검증(가상 HTML 테스트만).

## Phase 03-4. 자동 스크롤 수집기 — 2026-12-05

- **수행**
  - `features/zeta/collect/collector.ts`(+ 테스트 11개): `collectMessages(view, options)`. 화면 조작은 `ChatView` 인터페이스로 분리해 가짜 가상 스크롤로 테스트한다.
    1. 맨 아래로 내려 가장 최신 메시지를 기준점으로 잡는다. 이후 새로 생긴 메시지는 넣지 않는다.
    2. 화면 높이의 80%씩 위로 스크롤하며 DOM이 잠잠해지면 그려진 행을 파싱해 messageId로 모은다.
    3. 화면끼리 겹치는지(안 겹치면 continuity MISSING), 화면 안 행 순서와 ID 순서가 맞는지(안 맞으면 UNKNOWN) 기록한다.
    4. 맨 처음 안내 도달(전체) 또는 시작일 이전 메시지 확인(직접 날짜)이면 멈춘다(시작 경계 CONFIRMED). 더 올라가지 않고 이전 대화도 안 불러오면 STUCK, 상한(스크롤 1500회·5분·5000개)을 넘으면 LIMIT으로 멈춘다(시작 경계 MISSING).
    5. 완료·취소 모두 같은 채팅 프레임(run 값·스크롤 영역 그대로)일 때만 원래 스크롤 위치로 돌린다. 채팅방이 바뀌면 되돌리지 않는다.
    - 대화 순서는 `data-index`가 아니라 메시지 ID 숫자로 정한다. 맨 위에서 이전 대화를 더 불러오면 행 index가 밀리는 경우를 테스트로 재현했다.
    - 응답 생성 중 표시(`message-loading`)가 있으면 끝 경계 UNKNOWN. 같은 메시지를 다시 읽었을 때 내용이 다르면 `contentChanged`.
  - `collect/dom-chat-view.ts`: 실제 DOM 구현. 스크롤 영역은 메시지 행의 조상 중 `overflow-y: auto|scroll`인 요소(`flex-col-reverse`, 맨 아래 0·위로 음수). 안정화는 최소 250ms, DOM 변화가 300ms 없을 때까지, 최대 2초.
  - 통신: `tabs.connect(…, { frameId, name: 'collect' })` Port. Side Panel이 START(세션 ID, 시작 시각)를 보내면 프레임이 PROGRESS·RESULT를 보낸다. Port가 끊기면(패널 닫기·취소) 프레임은 멈추고 스크롤을 되돌린다. 세션 ID가 다른 늦은 응답은 버린다. Port 하나에 수집 하나, 프레임에서 한 번에 하나만 돈다. 메시지 Schema는 `messages.ts`(`CollectRequestSchema`, `CollectEventSchema`).
  - `collect/kst-time.ts`(+ 테스트): KST 날짜 00:00 → epoch ms.
  - 개발 빌드 전용 확인: "제타 연결 · 파서 · 수집" 화면의 프레임별 "자동 수집 (03-4)"(시작일 선택, 취소). 상태·멈춘 이유·근거·통계(개수·스크롤 횟수·시간·위치 복원·수집 중 새 메시지)·기간과 메시지 목록을 보여 준다. 범위 필터와 완료 판정은 03-5에서 붙인다.
- **검증**
  - `pnpm validate`: 성공(extension 99 테스트).
  - 배포 번들: 수집기는 채팅 프레임 content script에 포함, 개발 확인 화면은 없음: 성공.
  - 실제 제타 1차(사용자 확인, 메시지 43개 방): `REACHED_FIRST_GUIDE`, 31개 3.5초, 연속 CONFIRMED, 위치 복원 성공. 하지만 **도입부 포함 앞쪽 12개가 빠지고** 끝 경계가 UNKNOWN이었다: 실패.
- **1차 실패 원인과 수정 (사용자 콘솔 확인)**
  - 새로고침 직후 행 index 18~31(불러온 목록 31개)이었다. 맨 위로 보내면 1.5초 안에 높이 9978 → 13015, 본 메시지 41개, index가 다시 1부터였다. 제타는 처음에 최근 메시지 일부만 불러오고 맨 위에 닿으면 이전 메시지를 더 불러온다. 그런데 **맨 처음 안내는 다 불러오기 전에도 불러온 목록 맨 위에 붙어 있어**, 수집기가 안내를 보자마자 멈췄다. 앞서 확인한 31개짜리 방은 한 번에 다 불러와져서 드러나지 않았다.
  - 끝 경계 UNKNOWN: `message-loading`이 리롤 메시지의 보이지 않는 다음 슬라이드 안에 있었다(생성 중 표시가 아님).
  - 수집기: 맨 처음 안내가 보여도 맨 위에서 1.5초씩 2번 더 기다려, 더 불러온 메시지가 없을 때만 `REACHED_FIRST_GUIDE`. 맨 위에서 안내 없이 멈추면 STUCK. 가짜 가상 스크롤도 제타처럼 안내를 늘 목록 맨 위에 두도록 바꾸고 "31개만 불러온 43개 방" 테스트를 추가했다.
  - 생성 중 판단: 보이지 않는 리롤 슬라이드 안의 `message-loading`은 뺀다.
  - 03-2 최초 플레이일도 같은 원인으로 실제보다 늦은 날짜를 잡을 수 있었다(이번 방은 도입부도 같은 날이라 드러나지 않음). 채팅 프레임은 안내가 보이는 동안 가장 오래된 메시지가 더 이른 것으로 바뀌면 다시 알리고, 패널은 같은 방에서 알아낸 날짜 중 가장 이른 날짜를 유지한다.
  - 알려진 한계: 맨 위에서 이전 대화를 불러오지 못하는데 안내는 보이는 경우(네트워크 지연이 3초를 넘는 등)는 완료와 구별하지 못한다.
  - `pnpm validate`: 성공(extension 100 테스트).
  - 실제 제타 2차(사용자 확인, 새로고침 직후 31개만 불러온 43개 방, 화면 중간에서 시작): `DONE · REACHED_FIRST_GUIDE`, 근거 시작·끝·연속 모두 CONFIRMED, 메시지 43개(내레이션 1·캐릭터 23·사용자 19), 시각 복원 43/43, 읽지 못한 부분 0, 기간 12/4 00:28~00:40, 스크롤 19회·9.7초, 위치 복원 성공: 성공.
    - 앞 12개는 행 index 1~12, 나머지 31개는 처음 불러온 목록의 index 1~31로 기록되어 있었다. index가 다시 매겨져도 ID 순서로 정렬해 순서가 맞았다. 개발 확인 화면은 목록 순서와 행 index를 따로 보여 주게 바꿨다.
    - 리롤된 마지막 메시지가 현재 슬라이드 내용·캐릭터 화자로 읽힘: 성공.
  - 수집 중 취소·패널 닫기 시 원래 스크롤 위치 복원: 성공(사용자 확인).
  - 직접 날짜(시작일 12/5, 12/5 메시지 2개가 추가된 방): 맨 아래 화면에 이미 12/4 메시지가 있어 스크롤 0회·0.6초에 `REACHED_RANGE_START`, 근거 모두 CONFIRMED: 성공(사용자 확인). 결과에는 범위 밖 12/4 메시지 13개가 함께 있으며, 범위 필터는 03-5에서 붙인다.

## Phase 03-5. 범위 필터 · 완료 판정 · 서버 입력 변환 — 2026-12-05

- **수행** (순수 함수, `features/zeta/collect/`, 테스트 14개)
  - `range-filter.ts`: 전체는 모두, 직접 날짜는 KST `[시작일 00:00, 종료일 다음 날 00:00)`. 직접 날짜인데 시각을 모르는 메시지가 있으면 `DATE_UNKNOWN`(범위 판정에 영향을 줄 수 있음).
  - `verdict.ts` `judgeCollection(outcome, range)`: 근거 5개(시작 경계·끝 경계·연속성·파싱·날짜). MISSING이 하나라도 있으면 INCOMPLETE(`COLLECTION_INCOMPLETE`), 아니면 UNKNOWN이 있으면 UNKNOWN(`COMPLETENESS_UNKNOWN`), 모두 CONFIRMED면 COMPLETE.
    - 파싱: 범위 안 메시지에 읽지 못한 본문이 있으면 MISSING, 같은 메시지 내용이 바뀌었으면 UNKNOWN. 범위 밖 메시지는 영향 없음. 화자·문단 종류 UNKNOWN은 본문이 보존되므로 허용.
    - 끝 경계: 맨 아래가 응답 생성 중이어도, 종료일 다음 날 이후 메시지를 봤다면 지난 기간의 끝은 확인된 것으로 본다.
    - COMPLETE여도 비어 있으면 생성하지 않는다: 전체(또는 수집 0개) `NO_MESSAGES`, 기간 `NO_MESSAGES_IN_RANGE`. 채팅방 변경은 `CONTEXT_CHANGED`.
  - `to-recap-input.ts`: COMPLETE이고 오류가 없을 때만 shared `GenerateRecapRequestSchema`로 검증한 요청(블록만, ID·시각·index 없음)과 `CoveredPeriod`(실제 첫·마지막 메시지 시각, 모르면 null)를 만든다. Schema 검증 실패는 예외 대신 `SCHEMA_MISMATCH`로 막는다.
  - 입력량 상한(`INPUT_TOO_LARGE`)은 Phase 04 실측 후 정한다(기술 문서 §5). 개발 확인 화면에 요청 크기(bytes)를 보여 참고값을 모은다.
  - 개발 확인 화면: 종료일 입력 추가, 범위·판정·근거 5개·서버 입력(메시지 수·크기·포함 기간, 보내지 않음)과 범위 안 메시지 목록을 보여 준다.
- **검증**
  - `pnpm validate`: 성공(extension 114 테스트).
  - 실제 제타(사용자 확인, 12/4 43개 + 12/5 2개 방): 성공.
    - 전체: `COMPLETE · 오류 없음`, 근거 5개 CONFIRMED, 서버 입력 45개·34,285 bytes(메시지당 약 760 bytes), 포함 기간 12/4 00:28 ~ 12/5 02:19, 스크롤 20회·10.1초.
    - 12/5 하루: 스크롤 0회·0.6초 수집 후 범위 안 2개만 남음, `COMPLETE`, 서버 입력 2개·1,407 bytes, 포함 기간 12/5 02:19.
    - 12/3 하루(대화 없는 날): 시작일 이전 메시지가 없어 맨 처음까지 올라간 뒤 `COMPLETE · NO_MESSAGES_IN_RANGE`, 서버 입력 만들지 않음.

## Phase 03-6. 수집 세션 무효화 · 수집 진단 — 2026-12-05

- **수행**
  - `features/zeta/collect/collection-session.ts`(+ 테스트 8개): 수집 → 범위 필터·완료 판정 → 서버 입력 변환을 세션 하나로 묶었다. 결과는 `READY`(요청·포함 기간) / `BLOCKED`(오류 코드) / `CANCELLED`. Phase 05의 생성 흐름이 이 세션을 쓴다.
    - 세션은 시작할 때의 탭·채팅방·채팅 프레임(frameId, documentId, run)에 묶인다(`connectionKey`). 같은 채팅방을 조용히 다시 인식해 연결 객체가 새로 만들어져도 값이 같으면 같은 세션이다.
    - `invalidate()`: 프레임 수집을 멈추고(Port 끊기 → 프레임이 멈추고 스크롤 복원) `CONTEXT_CHANGED`로 끝낸다. 그 뒤 도착한 결과는 버린다.
    - 결과 전에 프레임이 사라지면(새로고침·이동) `CONTEXT_CHANGED`, 스크롤 영역이 없으면 `COLLECTION_INCOMPLETE`.
  - `hooks/use-collection-session.ts`: 현재 채팅방 연결(`useActiveRoom`)의 키가 세션 키와 달라지면 무효화한다. 새로 시작하거나 화면을 떠나면 이전 세션을 취소하고, 끝났거나 무효화된 세션의 늦은 진행·결과는 화면에 반영하지 않는다.
  - 개발 확인 화면 정리: 프레임에 고정되어 무효화를 시험할 수 없던 수집 버튼을 없애고, 현재 채팅방을 따라가는 "수집 진단 (03-4~03-6)" 메뉴(`collection-diagnostics.tsx`)로 옮겼다. "제타 연결 · 파서"에는 연결·Port·보이는 메시지 파싱만 남겼다.
- **검증**
  - `pnpm validate`: 성공(extension 122 테스트). 배포 번들에 수집 진단 화면 없음: 성공.
  - 실제 제타(사용자 확인): 정상 수집 `READY`·45개·10.0초. 수집 중 다른 탭으로 전환(NOT_ZETA)·제타 홈으로 이동(NOT_IN_ROOM) 시 `BLOCKED · CONTEXT_CHANGED`: 성공.
  - 채팅방에서 다른 채팅방으로 바로 이동, iframe 교체: 미검증(같은 키 비교 로직, 테스트로만 확인).

## Phase 03 정리 — 2026-12-05

- 제타 채팅방 인식(S-01·S-02 진입) → 채팅 iframe 직접 통신 → 메시지 파서 → 자동 스크롤 수집 → 범위 필터·완료 판정·서버 입력 변환 → 세션 무효화까지 구현하고, 실제 제타(주찬영 방 45개, 폐급 스파이들 방)에서 확인했다.
- 실제 확인으로 발견해 고친 문제: 플롯 제목 위치(트러블슈팅 19), 스크롤 후 최초 플레이일(20), 가상 스크롤로 헛짚은 내레이션 구조 확인(21), 처음 31개만 불러오는 동작 때문에 앞쪽이 빠진 수집(22).
- 남은 것(다른 Phase에서): 생성 버튼 → 수집 세션 → 서버 호출과 S-05/S-06 화면 연결(05), 입력량 상한(04), 여러 방·긴 방(수백 개) 실측(06).
- 알려진 한계: 표본이 방 2개다. 맨 위에서 이전 대화를 불러오는 데 3초를 넘기면 완료와 구별하지 못한다. 메시지 시각은 공식 보장이 없는 ID 규칙이다.
