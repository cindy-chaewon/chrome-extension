# PREVIOUSLY ON

> 내가 만들어 온 이야기를 다시 만나다.

**PREVIOUSLY ON**은 제타(zeta) 사용자가 AI 캐릭터와 직접 만들어 온 이야기를
소설이나 드라마의 "지난 이야기"처럼 다시 감상하고, 자연스럽게 플레이를 이어갈 수 있도록 돕는 Chrome Extension입니다.

## 제품 목적과 핵심 경험

단순한 대화 요약 도구나 AI 캐릭터 기억력 개선 도구가 아닙니다. AI는 새로운 이야기를 창작하지 않고,
**사용자가 실제로 만들어 온 이야기를 재구성**합니다.

- 이전 이야기 회상 · 내가 만든 이야기 감상 · 몰입 회복 · 자연스러운 플레이 재개

핵심 흐름 (계획):

1. 제타 채팅방에서 Extension 실행 → Chrome Side Panel이 현재 채팅방과 플롯 제목을 인식
2. 전체 또는 날짜 범위 선택 → 외부 AI 전송에 명시적으로 동의
3. 선택 범위의 대화를 DOM에서 수집하고 검증 → NestJS 서버를 거쳐 Gemini로 생성
4. 에피소드 제목 · 소개 · 서사형 본문 · 맞춤형 핵심 콘텐츠를 감상
5. (선택) 복사 또는 로컬 저장 → 제타 플레이로 복귀

## 현재 개발 상태

**Phase 01 — 프로젝트 초기 환경 구축 완료.** 아직 MVP 기능은 구현되지 않았습니다.

| 구분                                                           | 상태                                             |
| -------------------------------------------------------------- | ------------------------------------------------ |
| 모노레포, 빌드, 품질 도구 (Turborepo, pnpm, Biome, TypeScript) | 구현 · 검증                                      |
| Chrome Side Panel + Background Service Worker                  | 구현 · 빌드 검증 (Toolbar 클릭은 수동 확인 필요) |
| Tailwind CSS v4 + shadcn/ui Button + TanStack Query            | 구현 · 검증                                      |
| NestJS `GET /health` + Shared Zod Schema                       | 구현 · 검증                                      |
| 개발용 서버 연결 확인 화면                                     | 구현 (개발 검증용, 최종 화면에는 노출하지 않음)  |
| 제타 채팅방 인식, 대화 수집, Gemini 생성, 지난 이야기 UI, 저장 | **계획** (다음 Phase)                            |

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
│   │   ├── lib/                   # config · api-client · query-client · utils(cn)
│   │   ├── styles/globals.css     # Tailwind v4 + Semantic Token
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
├── docs/{product,technical,development}/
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

- **Local First, Deployment Ready**: 지금은 로컬 서버로 실행합니다. 배포할 때는 환경변수만 바꾸면 됩니다.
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

현재는 로컬 실행이 기준입니다. 서버를 배포할 때 바꿀 부분은 다음과 같습니다.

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

- [CLAUDE.md](CLAUDE.md): AI 협업 규칙과 프로젝트 규칙
- [docs/development/DECISIONS.md](docs/development/DECISIONS.md): 기술 의사결정
- [docs/development/DEVELOPMENT_LOG.md](docs/development/DEVELOPMENT_LOG.md): 개발 및 검증 기록
- `docs/product`, `docs/technical`: 제품 기획과 기술 PoC 문서 (추가 예정)
