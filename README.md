# PREVIOUSLY ON

> 내가 만들어 온 이야기를 다시 만나다.

**PREVIOUSLY ON**은 제타(zeta)에서 사용자와 캐릭터가 함께 만들어 온 이야기를 한 편의 에피소드로 재구성해 감상하고,
원하는 이야기를 저장하거나 다시 만나볼 수 있게 하는 **제타 웹 전용 Chrome Extension (Side Panel)** 입니다.

## 제품 목적과 핵심 경험

단순한 대화 요약 도구나 AI 캐릭터 기억력 개선 도구가 아닙니다. AI는 새로운 이야기를 창작하지 않고,
**사용자가 실제로 만들어 온 이야기를 재구성**합니다.

- 이전 이야기 회상 · 내가 만든 이야기 감상 · 몰입 회복 · 자연스러운 플레이 재개

### 핵심 사용자 흐름

1. 제타 채팅방에서 툴바 아이콘 클릭 → Chrome Side Panel 실행
2. 현재 채팅방과 플롯을 자동 인식
3. 이야기 범위 선택: **처음부터 지금까지** 또는 **직접 날짜 선택**
4. **지난 이야기 만들기** → 익스텐션이 채팅창을 자동 스크롤하며 대화를 수집하고 검증
5. 자체 서버(NestJS)를 거쳐 Google Gemini가 지난 이야기 생성 → 완료되면 결과 화면으로 자동 이동
6. 지난 이야기 감상 → (선택) 저장 또는 복사
7. Chrome Side Panel을 닫고 제타 플레이로 복귀

### 주요 기능 (MVP)

| 화면                      | 기능                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| S-01 서비스 진입          | 제타 사이트·채팅방 확인, 채팅방·플롯 자동 인식, 인식 중 로딩, 실패 시 다시 시도, 탭·채팅방 변경 감지 |
| S-02 메인 — 만들기        | 현재 플롯 표시, 범위 선택(전체 / 날짜), 날짜 유효성 확인, Google Gemini 전달 안내, 생성 요청         |
| S-03 메인 — 저장한 이야기 | 현재 채팅방의 저장 목록(최근 저장순), 빈 상태, 로딩(Skeleton), 조회 실패                             |
| S-05 생성 진행            | 자동 스크롤 수집·검증, 일러스트 애니메이션 + 약 3초 간격 순환 문구, 생성 취소, 오류 안내와 재시도    |
| S-06 새로 생성한 이야기   | 감상, 저장(성공 시 Toast + "보러 가기"), 복사, 저장 불가 안내, 미저장 결과 확인(M-03)                |
| S-07 저장한 이야기 상세   | 불변 스냅샷 재감상(AI 재호출 없음), 복사, 삭제(M-02 확인)                                            |

지난 이야기는 에피소드 제목, 이야기 범위, 생성일, 한눈에 보는 지난 이야기(1~2문장), 우리의 지난 이야기(2~5문단)를 기본으로 하고,
이야기에 맞는 맞춤형 콘텐츠(최대 2개 유형)와 아직 끝나지 않은 이야기(최대 3개)를 선택적으로 보여 줍니다.

진행률·예상 완료 시간 표시, 별도 AI 전송 동의 모달, 임시 결과 복구, 설정 화면, 검색·필터, 편집·재생성, 테마 전환 등은
MVP에서 제외했습니다. 전체 기능과 제외 목록은 [기능명세서](docs/product/functional-specification.md)를 참고하세요.

## 현재 개발 상태

**Phase 01 — Project Initialization 완료, Phase 02 — UI Markup & Component 준비 중.** 아직 MVP 기능은 구현되지 않았습니다.

| 구분                                                            | 상태                                                                    |
| --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 모노레포, 빌드, 품질 도구 (Turborepo, pnpm, Biome, TypeScript)  | 구현 · 검증 성공 (`pnpm validate`)                                      |
| Chrome Side Panel + Background Service Worker                   | 구현 · 실제 Chrome에서 툴바 클릭으로 Side Panel 실행 확인               |
| React UI 렌더링 (Tailwind CSS v4, shadcn/ui Button, Pretendard) | 구현 · 실제 Chrome에서 확인                                             |
| NestJS `GET /health` + Shared Zod Schema + TanStack Query       | 구현 · 실제 Chrome Side Panel에서 "연결 성공" 확인                      |
| 개발용 Chrome 프로필에서 제타 접속                              | 확인 (사용자)                                                           |
| 개발용 서버 연결 확인 화면                                      | 구현 (개발 검증용, 최종 화면에는 노출하지 않음)                         |
| Figma 기반 UI 마크업, 디자인 토큰(다크 테마), Mock Data         | **예정** (Phase 02)                                                     |
| 제타 채팅방 인식, 자동 스크롤 대화 수집·검증                    | **예정** (Phase 03)                                                     |
| Gemini 생성 API                                                 | **예정** (Phase 04)                                                     |
| 복사, 로컬 저장·조회·삭제                                       | **예정** (Phase 05, 저장·조회는 로컬 기록 보호 정책 검증 후에만 활성화) |

### 개발 환경 검증 기록

| 항목                                               | 결과       | 근거                                                                 |
| -------------------------------------------------- | ---------- | -------------------------------------------------------------------- |
| `pnpm validate` (check → typecheck → test → build) | 성공       | Zod CSP 수정 후에도 재실행해 통과                                    |
| dev 모드 콘솔 오류 수정 후 재확인                  | 성공       | host_permissions, Service Worker 캐시, Zod CSP 문제 수정 후 오류 0건 |
| Extension HMR                                      | 성공       | headless Chrome에서 `App.tsx` 수정이 열린 Side Panel에 반영          |
| 개발용 프로필 로그인 유지 (dev 재시작 후)          | **미검증** | 제타 접속은 확인했지만, 재시작 후 로그인 유지는 확인 기록 없음       |
| VSCode 저장 시 Biome 포맷                          | **미검증** | CLI(`pnpm check`, husky pre-commit)로만 확인                         |

상세 기록: [docs/development/DEVELOPMENT_LOG.md](docs/development/DEVELOPMENT_LOG.md)

## 개발 순서

| Phase | 이름                          | 내용                                                                         | 상태    |
| ----- | ----------------------------- | ---------------------------------------------------------------------------- | ------- |
| 01    | Project Initialization        | 프로젝트 초기 세팅, 공통 개발 환경                                           | 완료    |
| 02    | UI Markup & Component         | Figma 기반 마크업, 디자인 토큰, 공통 컴포넌트, Mock Data, 화면 상태·인터랙션 | 준비 중 |
| 03    | Zeta Integration & Collection | 채팅방 인식, iframe 통신, 자동 스크롤, 대화 수집·검증                        | 예정    |
| 04    | Gemini & Server Integration   | NestJS 생성 API, Gemini 연동, 프롬프트, 구조화 응답 검증                     | 예정    |
| 05    | Feature Integration           | 실제 데이터 연결, 생성 상태, 복사, 조건부 로컬 저장·조회·삭제                | 예정    |
| 06    | QA & UI Refinement            | 실제 환경 테스트, 오류·예외 처리, 디자인 보완                                | 예정    |
| 07    | Submission                    | 최종 README, 설치·실행 방법, 프로덕션 빌드, 시연 자료                        | 예정    |

서버 배포는 핵심 기능 구현 이후 필요에 따라 별도로 진행합니다.

## 기술 스택

| 영역          | 기술                                                                    |
| ------------- | ----------------------------------------------------------------------- |
| Monorepo      | Turborepo 2.11 · pnpm workspace                                         |
| Extension     | WXT 0.21 (Vite 8) · React 19 · TypeScript 6.0 · Chrome Side Panel (MV3) |
| UI            | Tailwind CSS 4.3 · shadcn/ui (radix) · CVA · clsx + tailwind-merge      |
| Server State  | TanStack Query 5                                                        |
| Backend       | NestJS 12 (ESM) · Vitest 4                                              |
| Validation    | Zod 4 (Shared 패키지)                                                   |
| Lint / Format | Biome 2.6                                                               |
| AI (예정)     | Google Gemini API (서버에서만 호출)                                     |

선택 이유는 [docs/development/DECISIONS.md](docs/development/DECISIONS.md)를 참고하세요.

## 프로젝트 구조

```text
.
├── apps/
│   ├── extension/                 # @previously-on/extension (WXT + React)
│   │   ├── entrypoints/
│   │   │   ├── background.ts      # Toolbar 클릭 → Side Panel 열기
│   │   │   └── sidepanel/         # index.html · main.tsx · App.tsx
│   │   ├── components/ui/         # shadcn/ui (button)
│   │   ├── features/dev-tools/    # 개발 검증용 서버 연결 확인
│   │   ├── lib/                   # config · api-client · query-client · utils(cn) · zod-config
│   │   ├── assets/fonts/          # Pretendard Variable (woff2)
│   │   ├── styles/globals.css     # Tailwind v4 + Semantic Token + @font-face
│   │   ├── public/icon/
│   │   ├── components.json
│   │   └── wxt.config.ts
│   └── server/                    # @previously-on/server (NestJS)
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   ├── config/env.ts      # .env 로드 + Zod 검증
│       │   └── health/            # module · controller · service · spec
│       └── test/health.e2e-spec.ts
├── packages/
│   └── shared/                    # @previously-on/shared (Zod Schema + 타입)
├── docs/
│   ├── product/functional-specification.md   # 기능명세서 v3.0 (MVP Final)
│   ├── development/                           # DECISIONS · DEVELOPMENT_LOG
│   └── technical/                             # recap-technical-specification (설계 초안)
├── .claude/skills/commit/         # Claude Code 커밋 스킬
├── .husky/                        # pre-commit (Biome) · commit-msg
├── biome.json · turbo.json · pnpm-workspace.yaml · package.json
└── CLAUDE.md
```

## 시스템 아키텍처

```text
┌──────────── Chrome ────────────┐
│ Side Panel (React)             │   HTTP (host_permissions)   ┌──────────────┐        ┌────────────┐
│  └ TanStack Query ─────────────┼────────────────────────────▶│ NestJS       │──(예정)▶│ Gemini API │
│ Background Service Worker      │                             │ 127.0.0.1    │        └────────────┘
│ chrome.storage.local (예정)     │                             │ API Key 보관  │
└────────────────────────────────┘                             └──────────────┘
          └──────────── @previously-on/shared (Zod Schema · API Contract) ────────────┘
```

- **Local First, Deployment Ready**: 지금은 로컬 서버로 실행합니다. 배포 주소로 바꿀 때 코드 구조는 그대로 두고 환경변수로 주소를 바꾸지만,
  그것만으로 안전한 배포가 되지는 않습니다. 공개 서버는 아래 [배포 전 체크리스트](#배포-전-체크리스트-아직-구현되지-않음)를 충족해야 합니다.
- 선택한 대화는 생성 요청 시에만 자체 서버를 거쳐 Google Gemini로 전달됩니다(Phase 04 예정). Gemini API Key는 서버에만 둡니다.
- 서버는 DB가 없으며 대화 원문과 생성 결과를 영구 저장하지 않습니다. 저장한 이야기는 브라우저의 chrome.storage.local에만 둡니다(예정).

## 요구 환경

| 항목    | 버전                                                                  |
| ------- | --------------------------------------------------------------------- |
| Node.js | `>=22.12` (개발·검증: **24.9.0**, Node 24 LTS 권장, `.nvmrc`=24)      |
| pnpm    | **9.4.0** (`packageManager` 필드). Corepack 사용 시 `corepack enable` |
| Chrome  | **116 이상** (`sidePanel.setPanelBehavior`). 검증: Chrome 158         |
| OS      | macOS에서 검증                                                        |

## 시작하기

### 1. 설치

```bash
pnpm install
```

### 2. 환경변수

```bash
cp apps/server/.env.example apps/server/.env
cp apps/extension/.env.example apps/extension/.env
```

| 파일                  | 변수                      | 기본값                  | 설명                                                                               |
| --------------------- | ------------------------- | ----------------------- | ---------------------------------------------------------------------------------- |
| `apps/server/.env`    | `HOST`                    | `127.0.0.1`             | Loopback 바인딩 (외부 네트워크 비노출)                                             |
|                       | `PORT`                    | `3000`                  |                                                                                    |
|                       | `GEMINI_API_KEY`          | (비움)                  | 다음 Phase에서 사용. **서버 전용 비밀값**                                          |
| `apps/extension/.env` | `WXT_PUBLIC_API_BASE_URL` | `http://127.0.0.1:3000` | 공개 값(빌드 결과물에 포함). Manifest host_permissions가 이 origin으로 자동 생성됨 |

- 실제 `.env`는 Git에서 제외됩니다. `WXT_PUBLIC_*`에는 절대 비밀정보를 넣지 마세요.
- 서버 `.env`가 없으면 기본값으로 실행되고, 셸이나 배포 플랫폼의 환경변수가 `.env`보다 우선합니다.
- Extension `.env`가 없으면 설치는 되지만 `dev`/`build`는 안내 메시지와 함께 실패합니다.

### 3. 개발 실행

```bash
pnpm dev             # Shared watch + NestJS(127.0.0.1:3000) + WXT dev(3100, 개발용 Chrome 자동 실행)
pnpm dev:server      # 서버만 (+ Shared watch)
pnpm dev:extension   # Extension만 (+ Shared watch)
```

- `pnpm dev`는 개발 전용 Chrome 프로필(`apps/extension/.wxt/chrome-data`, Git 제외)로 Chrome을 띄우고 Extension을 자동 설치합니다.
  개인 Chrome 프로필과 분리되며, dev를 다시 실행해도 로그인 상태와 chrome.storage가 유지됩니다(`.wxt`를 지우면 초기화).

### 4. Health Check

```bash
curl http://127.0.0.1:3000/health
# {"status":"ok","service":"previously-on-server"}
```

Gemini API Key 없이도 동작하며, 외부 API를 호출하지 않습니다.

### 5. Side Panel 열기

1. `pnpm dev`로 열린 Chrome에서 `chrome://extensions` → 오른쪽 위 **개발자 모드** 켜기 (처음 한 번. 꺼져 있으면 수동 새로고침 시 Extension이 비활성화됨)
1. 툴바의 퍼즐 아이콘 → **PREVIOUSLY ON** 고정(핀)
1. 아이콘 클릭 → 오른쪽에 Side Panel이 열림
1. **서버 연결 확인** 버튼 → "연결 성공: previously-on-server (ok)" 표시 (서버가 꺼져 있으면 "연결 실패" 표시)

## 프로덕션 빌드

```bash
pnpm build              # 전체 (shared → extension, server)
pnpm build:extension    # → apps/extension/.output/chrome-mv3/
pnpm build:server       # → apps/server/dist/ (Extension은 빌드하지 않음)
pnpm start:server       # node apps/server/dist/main.js (127.0.0.1:3000)
pnpm zip:extension      # → apps/extension/.output/previously-on-0.0.0-chrome.zip
```

### 압축해제된 Extension 설치 (일반 Chrome)

1. `pnpm build:extension`
2. Chrome에서 `chrome://extensions` → 우측 상단 **개발자 모드** 켜기
3. **압축해제된 확장 프로그램을 로드합니다** → `apps/extension/.output/chrome-mv3` 선택
4. 툴바 아이콘 클릭 → Side Panel 열림 (서버는 `pnpm start:server` 또는 `pnpm dev:server`로 실행)

## 코드 품질과 테스트

```bash
pnpm lint            # Biome lint
pnpm format          # Biome format 적용
pnpm format:check    # 포맷 검사
pnpm check           # lint + format + import 정렬 검사
pnpm check:fix       # 안전한 자동 수정만 적용
pnpm typecheck       # 전체 TypeScript 검사 (Turbo)
pnpm test            # 테스트 (Turbo)
pnpm validate        # check → typecheck → test → build (실패 시 non-zero 종료)
```

- 테스트는 현재 **server**에만 있습니다(Vitest: Health Controller와 DI 단위 테스트, `/health` e2e). extension과 shared에는 test 스크립트가 없어 `pnpm test` 대상에서 제외됩니다.
- VSCode: 추천 확장(Biome, Tailwind CSS IntelliSense)을 설치하면 저장 시 포맷, import 정렬, 안전한 자동 수정이 적용됩니다.

## 커밋 규칙

`pnpm install` 시 husky가 Git hook을 자동으로 설정합니다.

- **pre-commit**: 스테이징된 파일에 `biome check`를 실행합니다. 오류가 있으면 커밋이 중단됩니다 → `pnpm check:fix` 후 다시 `git add`.
- **commit-msg**: `<type>(<scope>): <subject>` 형식이 아니면 커밋이 중단됩니다.

```text
feat(extension): 현재 제타 채팅방 인식 추가
fix(server): 잘못된 PORT 값 검증 메시지 수정
design(extension): 지난 이야기 카드 여백 조정
docs: README 실행 방법 보완
```

type: `feat` `fix` `design`(UI·스타일) `refactor` `style`(코드 포맷만) `docs` `test` `chore` `build` `ci` `perf` `revert`
· scope(선택): `extension` `server` `shared` `docs` `deps` `config`. 상세 규칙: [.claude/skills/commit/SKILL.md](.claude/skills/commit/SKILL.md)

## 배포 방향 (미수행)

현재는 로컬 실행이 기준입니다. 서버를 배포할 때 바꿀 **설정**은 다음과 같습니다. 설정 변경만으로 안전한 배포가 되지는 않으며, 아래 체크리스트를 먼저 충족해야 합니다.

1. **Server**: 플랫폼 환경변수 `HOST=0.0.0.0`, `PORT=<플랫폼 값>`, `GEMINI_API_KEY` → `pnpm build:server && pnpm start:server`
2. **Extension**: `apps/extension/.env.production`에 `WXT_PUBLIC_API_BASE_URL=https://<배포 주소>` → `pnpm zip:extension`
   (host_permissions가 해당 origin으로 자동 변경됨)

### 배포 전 체크리스트 (아직 구현되지 않음)

공개 서버를 아래 항목 없이 안전한 상태로 간주하지 않습니다. CORS, Extension ID, 클라이언트에 포함된 고정 키만으로는 서버를 보호할 수 없습니다.

- [ ] HTTPS
- [ ] API 접근 보호 (인증 또는 그에 준하는 수단)
- [ ] Rate Limiting, AI 요청량과 비용 제한
- [ ] 요청 Body 크기 제한, Timeout
- [ ] 민감한 데이터(대화 원문, 키) 로그 방지
- [ ] Gemini 제공자의 실제 데이터 처리 정책 확인과 사용자 고지
- [ ] CORS 정책 재검토 (현재 미적용. Extension은 host_permissions로 통신)
- [ ] 운영 환경변수 관리 (비밀 저장소)
- [ ] 응답 헤더 정리 (예: `X-Powered-By`)

## 문서

- [docs/product/functional-specification.md](docs/product/functional-specification.md): 기능명세서 v3.0 (제품 기능·동작 기준)
- [Figma 최종 디자인과 Screen Flow](https://www.figma.com/design/LczkpQb3LBJxet1Ts7MLDi/%EC%A0%9C%ED%83%80): 시각적 디자인·화면 상태·인터랙션 기준 (접근 권한 필요)
- [docs/technical/recap-technical-specification.md](docs/technical/recap-technical-specification.md): 제타 수집 PoC 관찰, Schema 설계, Gemini 계획, Chrome 검증 체크리스트 (설계 초안)
- [CLAUDE.md](CLAUDE.md): AI 협업 규칙과 프로젝트 규칙
- [docs/development/DECISIONS.md](docs/development/DECISIONS.md): 기술·제품 의사결정
- [docs/development/DEVELOPMENT_LOG.md](docs/development/DEVELOPMENT_LOG.md): 개발 및 검증 기록
- [docs/development/TROUBLESHOOTING.md](docs/development/TROUBLESHOOTING.md): 개발 중 어려웠던 문제와 해결 과정
