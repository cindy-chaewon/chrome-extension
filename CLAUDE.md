# CLAUDE.md

Claude Code와 협업할 때 지속적으로 지켜야 하는 규칙. 제품 기능과 동작은 `docs/functional-specification.md`(기능명세서 v3.0), 시각적 디자인과 화면 상태는 Figma를 기준으로 한다.

## Project Overview

**PREVIOUSLY ON** — "내가 만들어 온 이야기를 다시 만나다."

제타(zeta) 사용자가 AI 캐릭터와 직접 만들어 온 이야기를 한 편의 에피소드("지난 이야기")로 재구성해 감상하고,
저장하거나 다시 만나볼 수 있게 하는 제타 웹 전용 Chrome Extension (Side Panel). 요약 도구나 캐릭터 기억력 개선 도구가 아니다.
AI는 새 이야기를 창작하지 않고, 사용자가 실제로 만든 이야기를 재구성한다.

- 핵심 흐름: Side Panel 실행 → 제타 채팅방·플롯 자동 인식 → 이야기 범위 선택(처음부터 지금까지 / 직접 날짜 선택) →
  지난 이야기 만들기 → 대화 자동 수집(자동 스크롤)·검증 → NestJS → Gemini → 지난 이야기 감상 → (선택) 저장·복사 →
  Chrome Side Panel 닫기로 제타 플레이 복귀
- 화면: S-01 서비스 진입 · S-02 메인(만들기) · S-03 메인(저장한 이야기) · S-05 생성 진행 · S-06 새로 생성한 이야기 ·
  S-07 저장한 이야기 상세 · M-02 삭제 확인 · M-03 미저장 결과 확인. 상세는 기능명세서를 본다.
- 전략: **Local First, Deployment Ready** — 지금은 로컬 NestJS로 실행한다. 배포 주소로 바꿔도 구조는 그대로지만, 공개 배포는 보안 요건(HTTPS, API 접근 보호, 사용자별 요청량·AI 비용 제한, 운영 비밀 관리, Gemini 데이터 처리 고지·동의, CORS·응답 헤더 정리)을 충족한 뒤에만 한다. 이미 구현된 것: 요청량 제한(동시 1·분당 5), Body 1MB·입력 120,000자 제한, Timeout, 원문·결과 로그 미기록.

### MVP 제외 (임의로 다시 구현하지 않는다)

회원가입/로그인 · 온보딩 · 설정 화면 · 이야기 보관 공간/전체 채팅방 보관함 · 서버 DB · IndexedDB · 동기화/클라우드 저장 ·
임시 생성 결과 저장·복구 · 별도 AI 전송 동의 모달·체크박스 · 기록 보호 전용 화면(Locked) · 상세 조회 실패 전용 화면(Not Found) ·
대표 이미지 생성 · 명대사/원문 인용 · 다음 대사 추천 · 콘텐츠 직접 편집·개별 재생성 · 저장 목록 검색·필터 ·
새로운 이야기 만들기 전용 버튼 · 다시 이야기 속으로(플레이 복귀) 전용 버튼 · 라이트/다크 테마 전환 · 제타 내부 API·인증정보 활용.

과제 범위에서는 기록 보호 조건(계정·사용자 구분)으로 저장·조회를 막지 않는다(DECISIONS D-22). 대신 아래 Product Rules의 데이터 최소화 원칙을 지킨다.

### Development Phases

| Phase | 내용                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------ |
| 01    | Project Initialization — 초기 세팅과 공통 개발 환경 (**완료**)                                         |
| 02    | UI Markup & Component — Figma 기반 마크업, 디자인 토큰, 공통 컴포넌트, Mock Data, 화면 상태 (**완료**) |
| 03    | Zeta Integration & Collection — 채팅방 인식, iframe 통신, 자동 스크롤, 대화 수집·검증 (**완료**)       |
| 04    | Gemini & Server Integration — 생성 API, Gemini 연동, 프롬프트, 구조화 응답 검증 (**완료**)             |
| 05    | Feature Integration — 실제 데이터 연결, 생성 상태, 복사, 조건부 로컬 저장·조회·삭제 (**완료**)         |
| 06    | QA & UI Refinement — 실제 환경 테스트, 오류·예외 처리, 디자인 보완 (**완료**)                          |
| 07    | Submission — 최종 README, 설치·실행 방법, 프로덕션 빌드, 시연 자료 (진행 중, v1.0.0)                   |

서버 배포는 핵심 기능 구현 이후 필요할 때 별도로 진행한다. 사용자가 요청하기 전에는 다음 Phase 작업을 시작하지 않는다.

### Architecture

```text
제타 탭 ─ zeta-page content script (채팅방 경로·iframe runId)
       └ 채팅 iframe(frame.pingpong.ai) ─ chat-frame content script (인식·자동 스크롤 수집)
                    ▲ tabs.sendMessage / Port (직접 통신, D-25)
apps/extension  Side Panel (WXT + React)  ──HTTP──▶  apps/server (NestJS)  ──▶  Gemini API
        │                                                  │
        └──────── packages/shared (Zod Schema + 타입, API Contract) ─┘
저장한 이야기: chrome.storage.local (Extension 안에서만)
```

- Extension: UI, 채팅방 인식, iframe DOM 수집, 범위 선택, API 호출, 결과 렌더링, chrome.storage.local
- Side Panel은 content script와 직접 통신한다. Background Service Worker는 아이콘 클릭 시 Side Panel을 여는 설정만 한다(D-25).
- Server: 요청 검증, Gemini API Key 관리, 프롬프트, Gemini 호출, 응답 검증, 요청량/입력 크기 제한. **DB 없음, 원문/결과 영구 저장 없음**
- Shared: Zod Schema와 `z.infer` 타입만. 브라우저 API·NestJS 의존성·환경변수·비밀정보 금지

### Tech Stack

pnpm workspace + Turborepo · WXT 0.21(Vite) + React 19 + TypeScript 6.0 · Tailwind CSS v4 + shadcn/ui(radix) + CVA ·
Lucide React · Sonner(Toast) · React DayPicker(달력) · TanStack Query 5 · NestJS 12 (ESM, Express) · `@google/genai`(Gemini) ·
Zod 4 · Vitest 4(happy-dom, Supertest) · Biome 2.6 (lint+format) + husky. 버전과 선택 이유: `docs/development/DECISIONS.md`.

사용하지 않음: Next.js, CSS-in-JS, ESLint/Prettier, IndexedDB, ORM/DB, 인증 라이브러리, 전역 상태 라이브러리.
새 라이브러리는 기존 스택으로 해결할 수 없는 이유를 먼저 검토한다.

## Commands (루트에서 실행)

```bash
pnpm dev                # shared watch + server(127.0.0.1:3000) + extension(WXT dev, 개발용 Chrome)
pnpm dev:server | pnpm dev:extension
pnpm build | build:server | build:extension
pnpm start:server       # 빌드된 서버 실행 (node dist/main.js)
pnpm zip:extension      # apps/extension/.output/previously-on-<version>-chrome.zip
pnpm check | check:fix  # Biome (lint + format + import 정렬)
pnpm typecheck | test
pnpm validate           # check → typecheck → test → build (실패 시 non-zero)
```

## Codebase Conventions

- **Server는 ESM**: 상대 import는 `.js` 확장자로 끝난다 (`./health.service.js`). `__dirname` 대신 `import.meta.dirname`. 테스트는 Vitest (`vi.fn()`).
- 테스트는 세 패키지 모두 Vitest다: extension(`*.test.ts`, DOM 파싱 테스트는 happy-dom), shared(`*.test.ts`), server(`*.spec.ts`, e2e는 `test/`·Supertest). 자동 테스트는 실제 Gemini를 호출하지 않는다. 실제 호출 평가(`apps/server/scripts/eval-recap.eval.ts`, `pnpm --filter @previously-on/server eval:recap`)는 수동으로만 실행한다.
- **NestJS DI 클래스는 값 import**. `import type { SomeService }`로 바꾸면 데코레이터 메타데이터가 사라져 DI가 런타임에 깨진다.
  Biome `useImportType`은 이 문제 때문에 `apps/server/**`에서 꺼져 있다. `health.controller.spec.ts`의 DI 테스트가 회귀를 잡는다.
- Extension은 WXT auto-import를 끈 상태(`imports: false`)다. `browser`는 `wxt/browser`에서, `defineBackground` 등은 `wxt/utils/*`에서 명시적으로 import한다.
- Extension 경로 alias: `@/*` → `apps/extension/*`. shadcn 컴포넌트는 `components/ui`, `cn`은 `lib/utils.ts` (clsx + tailwind-merge).
- shadcn 컴포넌트 추가: `cd apps/extension && pnpm dlx shadcn@4.24.0 add <name>`. 실행 후 `cn` npm 패키지가 추가되거나 import가 `"cn"`으로 생성되면 `@/lib/utils`로 바꾸고 누락된 의존성(radix-ui 등)을 확인한다 (DEVELOPMENT_LOG 참고).
- 디렉터리: `entrypoints/` 진입점, `components/ui` shadcn, `components/common` 공통 UI, `features/<domain>` 기능, `hooks/`, `lib/` API Client·유틸, `repositories/` chrome.storage 접근, `styles/`. 필요할 때 만든다 (빈 폴더 금지).
- Chrome은 Extension 페이지에 `body { font-family: system-ui; font-size: 75% }`를 **레이어 없이** 주입한다. body의 글꼴과 크기 규칙은 `@layer` 밖에 둬야 적용된다(`styles/globals.css`). 폰트 파일은 `assets/fonts/`에 둔다(Pretendard Variable, OFL).
- Zod 4의 eval 확인이 MV3 CSP 위반을 남기지 않도록 `lib/zod-config.ts`(`jitless`)를 Side Panel `main.tsx`의 첫 import로 유지한다.
- 타입과 Schema는 Shared에 한 번만 정의하고 `z.infer`로 타입을 얻는다. Extension과 Server가 같은 Schema로 검증한다.
- Shared를 바꾸면 dev 중에는 자동 반영된다(Server: `node --watch`가 shared dist 변경 감지). 빌드와 타입 검사는 Turbo가 Shared를 먼저 빌드한다.
- 개발용 Chrome 프로필은 `apps/extension/.wxt/chrome-data`(Git 제외)다. 수동 새로고침 전에 그 프로필의 `chrome://extensions` 개발자 모드가 켜져 있어야 한다. 테스트로 띄운 프로세스가 아닌 사용자의 dev 프로세스는 묻지 않고 종료하지 않는다.

## Development Principles

- 기술보다 제품 요구사항과 사용자 경험을 우선한다. 단순하고 유지보수하기 쉬운 구조를 고르고, 근거 없는 추상화를 피한다.
- UI, 비즈니스 로직, 저장소 접근(`repositories/`)을 분리한다.
- 런타임 동작을 확인하지 않은 코드는 완료로 보지 않는다.
- 사용자가 확정한 제품·기술 의사결정을 임의로 바꾸지 않는다. 기능명세서와 Figma가 충돌하면 임의로 정하지 않고 보고한다.

## Product Rules

- 현재 제타 채팅방 기준으로만 동작한다. 저장한 이야기도 채팅방 단위로 구분한다.
- 범위는 "처음부터 지금까지" 또는 "직접 날짜 선택"이다. 유효한 범위일 때만 생성 버튼을 활성화한다.
- 생성 진행(S-05)은 한 화면에서 일러스트 애니메이션 + 약 3초 간격 순환 문구로 표현한다. 문구는 실제 단계와 연동하지 않고, 진행률과 예상 완료 시간은 표시하지 않는다. 완료되면 결과 화면(S-06)으로 자동 이동한다.
- S-06 하단 고정 액션: 저장하기 · 복사하기. 저장 성공 시 화면을 유지하고 Toast를 띄우며, 저장하기 버튼이 "보러 가기"(→ S-03)로 바뀐다(중복 저장 불가).
- S-07 하단 고정 액션: 복사하기 · 삭제하기(M-02 확인).
- S-05 오류는 유형별로 다시 시도 · 범위 다시 선택 · 돌아가기 중 맞는 액션만 제공한다(기능명세서 오류 유형별 처리 표).
- S-06 뒤로가기: 미저장이면 M-03 확인, 이미 저장했으면 바로 S-02.
- 패널 닫기, 채팅방 변경, M-03 나가기 이후 미저장 결과는 폐기하며 복구하지 않는다.
- 저장은 선택적 편의 기능이다. 사용자가 명시적으로 선택했을 때만 결과를 저장하고, **원본 대화는 영구 저장하지 않는다**.
- 저장소는 chrome.storage.local이다. 저장한 이야기는 불변 스냅샷이며, 다시 볼 때 AI를 호출하지 않는다.
- Room ID는 채팅방 구분용이며 인증 수단이 아니다. 저장한 이야기는 Chrome 프로필 단위로 보관되어 같은 프로필 사용자에게 보일 수 있다. 과제 범위에서는 이를 알려진 제한으로 README에 밝히고 기록 보호 조건 없이 저장·조회를 활성화한다(D-22). 실제 배포 전에는 다시 검토한다.

## Data Collection Rules

- 제타 내부 API 호출 금지. 인증 토큰, 쿠키, 로그인 정보 수집·사용 금지. **DOM 기반 수집만** 한다.
- 사용자가 생성을 요청했을 때만, 선택한 현재 채팅방과 범위의 대화를 수집한다. 백그라운드 자동 수집이나 여러 채팅방 일괄 수집은 하지 않는다. 채팅방 인식 단계에서는 인식에 필요한 정보만 읽는다.
- 익스텐션의 자동 스크롤 수집을 구현하고 활성화한다. 과제 범위에서는 기술적으로 가능하면 구현하며, 이용정책 확인은 실제 배포 전에 다시 검토한다(DECISIONS D-24). 기술적 안정성은 Phase 03·06 실제 제타에서 검증했다(기술 명세 §8).
- 수집 완료·실패·취소 시, 같은 채팅방과 iframe이면 가능한 범위에서 원래 스크롤 위치로 복원한다.
- 메시지 순서는 실제 DOM과 검증된 대화 순서를 따른다.
- **COMPLETE 상태에서만 AI 생성을 요청한다**. INCOMPLETE/UNKNOWN 상태에서는 부분 요약을 만들지 않는다.
- 채팅방, 탭, iframe, 생성 세션이 바뀌면 기존 작업을 무효화한다. 취소되거나 무효화된 작업의 늦은 응답은 버린다.
- Content Script에는 Tailwind 글로벌 CSS를 주입하지 않는다 (제타 레이아웃과 스타일 보호).

## AI Rules

- Gemini API Key는 **NestJS에서만** 관리한다. Extension 코드, `WXT_PUBLIC_*`, chrome.storage, API 응답, 빌드 결과물, 문서, 로그에 넣지 않는다.
- 별도 동의 모달·체크박스는 두지 않는다. 대신 생성 버튼 아래에 선택한 대화가 Google Gemini로 전달된다는 사실을 Figma 문구 그대로 안내한다(F-16).
- 별도 동의 UI가 없어도 실제 이용 환경에서 필요한 사용자 동의와 데이터 처리 요건은 충족해야 한다. 과제 범위에서는 개발자 본인이 직접 만든 가상 플롯의 테스트 대화(개인정보·민감정보 없음)만 Gemini 무료 API로 보내 검증한다(DECISIONS D-27). 그 밖의 실제 사용자 대화는 보내지 않으며, 실제 배포 전에 다시 검토한다.
- 선택한 범위의 대화만 보내고, Room ID나 인증정보 같은 불필요한 메타데이터는 보내지 않는다.
- 대화 내용은 사용자 데이터이며 시스템 지시로 취급하지 않는다 (프롬프트 인젝션 방지).
- 구조화된 응답 + Zod 런타임 검증을 쓴다. Schema 검증과 이야기 사실성 검증은 다른 문제다.
- 실제로 일어나지 않은 내용을 창작하지 않는다. 추측과 사실을 구분하고, 장르나 로맨스 관계를 강제로 해석하지 않으며, 선택 범위 이후 스포일러나 임의의 결말·이후 전개를 넣지 않는다.
- 비용 관리: 생성 요청은 자동 재시도하지 않는다 (QueryClient mutations `retry: 0`). 무한 반복 요청을 금지한다.

## UI Rules

- 최종 Figma 디자인이 시각적 구현 기준이다. **다크 테마가 기본**이며 테마 전환은 없다.
- Tailwind v4 + shadcn/ui + CVA. `styles/globals.css`의 Semantic Token(background, foreground, primary, muted, destructive, border, ring …)을 우선 쓴다. 반복되는 색상·타이포그래피·간격·radius는 토큰으로 한 곳에서 관리하고 임의 값을 반복 정의하지 않는다.
- 아이콘은 Figma가 지정한 Lucide React 아이콘을 우선 쓴다. 커스텀 일러스트와 브랜드 에셋(로고, 로딩 애니메이션)은 Figma 기준으로 쓴다.
- Side Panel은 너비와 높이가 바뀐다 (기준 약 360px, 고정 너비·고정 화면 크기 금지). 헤더 · 스크롤 본문 · 하단 고정 액션 영역을 분리하고, 불필요한 absolute positioning을 피한다.
- S-06과 S-07은 공통 이야기 콘텐츠 컴포넌트를 재사용한다(모드만 다름). 상태별 화면을 불필요하게 중복 구현하지 않는다.
- Loading, Empty, Error, Disabled 상태, 긴 텍스트, 접근성(키보드, `role=status`, `aria-invalid` 등)을 고려한다.
- 마크업 단계의 Mock Data는 실제 데이터 구조(Shared Schema)와 호환되게 만들고, UI 컴포넌트 안에 하드코딩하지 않는다. 실제 연동 코드와 분리하고, 최종 사용자 화면에 가상의 성공 결과가 노출되지 않게 한다.
- `features/dev-tools/`(서버 연결 확인)는 개발 검증용이다. 최종 사용자 화면에 노출하지 않는다.

## Figma MCP Rules

- 디자인 파일: `https://www.figma.com/design/LczkpQb3LBJxet1Ts7MLDi/제타` (fileKey `LczkpQb3LBJxet1Ts7MLDi`). 원격 Figma MCP(claude.ai Figma)를 우선 쓰고, `node-id`가 있는 링크로 화면을 지정한다. 원격이 안 되면 Figma 데스크톱 앱 MCP를 쓴다(해당 파일이 열려 있어야 함).
- Figma MCP로 실제 디자인, 디자인 토큰(Design Tokens & Assets), 레이아웃, 컴포넌트 설계(shadcn 매핑), 아이콘, 에셋, 화면별 Note와 인터랙션 정책을 확인한다.
- Figma에 접근할 수 없으면 내용을 추측하지 않고 접근 불가 사실을 보고한다.
- 레이어 이름과 실제 표시 텍스트가 다를 수 있다. 문구와 정책은 스크린샷이나 디자인 컨텍스트의 실제 텍스트로 확인한다.
- 빨간 번호, 아이콘 이름 라벨, 노란 설명 메모(Note) 같은 기획 주석은 실제 UI에 넣지 않는다.
- Figma MCP가 반환한 코드는 참고용이다. 그대로 복사하지 않고 이 프로젝트의 스택·토큰·컨벤션에 맞게 구현한다. Figma에 적힌 설치 명령(`npx shadcn@latest …`)보다 위 shadcn 추가 규칙이 우선한다.

## AI Collaboration Rules

- 작업 전에 관련 코드와 `docs/`를 확인하고, 목적·범위·검증 기준을 파악한다. 계획과 주요 수정 파일을 먼저 설명한다.
- 요청받지 않은 기능을 함께 구현하지 않는다. 중요한 결정은 선택지와 이유를 설명하고, 사용자가 판단할 사항을 구분한다.
- 존재하지 않는 문서를 참조하거나 작성된 것으로 간주하지 않는다. 사용자가 요청하지 않은 기획·기술 문서를 새로 만들지 않는다.
- 오류는 근본 원인을 해결한다. Lint 규칙을 꺼서 오류를 숨기지 않으며, 예외가 필요하면 이유와 범위를 기록한다.
- 요청하지 않은 git commit/push를 하지 않는다. 비밀정보(`.env`)와 사용자 데이터를 불필요하게 읽거나 출력하지 않는다.
- 커밋은 `commit` 스킬(`.claude/skills/commit/SKILL.md`)을 따른다: `<type>(<scope>): <한국어 subject>`(type에 `design` 포함), 메시지는 사용자 확인 후 커밋, `--no-verify` 금지. husky hook이 Biome 검사(staged)와 메시지 형식을 강제한다.
- 작업 결과는 `docs/development/DEVELOPMENT_LOG.md`와 `DECISIONS.md`에 사실대로 기록한다.
- 개발 중 막혔다가 원인을 찾아 해결한 문제는 `docs/development/TROUBLESHOOTING.md`에도 문제 → 원인 → 해결 → 검증 → 배운 점 형식으로 추가한다(과제 제출용 정리). 확인하지 않은 원인은 추정으로 표시한다.

## Verification Rules

- 범위에 맞게 Format, Lint, Import 정렬, Type Check, Test, Build, 실제 동작을 확인한다 (`pnpm validate`).
- Biome은 타입 검사나 테스트를 대체하지 않는다. 빌드 성공과 Chrome 실행 성공은 다르다.
- 결과는 **성공 / 실패 / 미검증**으로 구분한다. Chrome GUI나 실제 제타 환경을 확인하지 못했다면 미검증으로 남기고 확인 방법을 안내한다.
- UI는 Figma와 비교해 확인한다. 비교하지 못한 화면은 미검증으로 남긴다.
- 테스트용으로 띄운 프로세스(dev 서버, Chrome)는 작업 후 종료한다.
