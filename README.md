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

지난 이야기는 에피소드 제목, 이야기 범위, 생성일, 한눈에 보는 지난 이야기(1~2문장), 우리의 지난 이야기(1~5문단)를 기본으로 하고,
이야기에 맞는 맞춤형 콘텐츠(최대 2개 유형)와 아직 끝나지 않은 이야기(최대 3개)를 선택적으로 보여 줍니다.

전체 기능과 제외 목록은 [기능명세서](docs/functional-specification.md)를 참고하세요.

## 화면 미리보기

| 1. 서비스 진입 (S-01)                                                                                  | 2. 지난 이야기 만들기 (S-02)                                                                                        |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/images/readme/01-entry.png" alt="제타 채팅방이 아닐 때의 서비스 진입 화면" width="300"> | <img src="docs/images/readme/02-create.png" alt="처음부터 지금까지 범위를 선택한 만들기 화면" width="300">          |
| 제타 채팅방이 아니면 안내와 제타 이동 버튼을, 채팅방이면 인식 후 메인으로 이동합니다.                  | 현재 플롯 제목을 보여 주고 "처음부터 지금까지"를 기본 범위로 선택합니다. 생성 버튼 아래에 Gemini 전달을 안내합니다. |

| 3. 직접 날짜 선택 (S-02)                                                                                       | 4. 생성 진행 (S-05)                                                                                   |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| <img src="docs/images/readme/03-date-range.png" alt="직접 날짜 선택 달력" width="300">                         | <img src="docs/images/readme/04-generating.png" alt="생성 진행 화면" width="300">                     |
| 시작일과 종료일을 고릅니다. 미래 날짜와 순서 오류를 막고, 최초 플레이일을 확인한 경우 그 이전 날짜도 막습니다. | 채팅창을 자동으로 스크롤해 대화를 모으고 검증한 뒤 지난 이야기를 만듭니다. 언제든 취소할 수 있습니다. |

| 5. 새로 생성한 이야기 (S-06)                                                                                      | 6. 저장 완료                                                                                         |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| <img src="docs/images/readme/05-result.png" alt="생성된 지난 이야기 화면" width="300">                            | <img src="docs/images/readme/06-saved-toast.png" alt="저장 완료 Toast와 보러 가기 버튼" width="300"> |
| 에피소드 제목, 한눈에 보는 지난 이야기, 우리의 지난 이야기, 맞춤형 콘텐츠, 아직 끝나지 않은 이야기를 보여 줍니다. | 저장하면 화면을 그대로 두고 Toast를 띄우며, 저장하기 버튼이 "보러 가기"로 바뀝니다.                  |

| 7. 저장한 이야기 (S-03)                                                               | 8. 저장한 이야기 상세 (S-07)                                                                 |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <img src="docs/images/readme/07-saved-list.png" alt="저장한 이야기 목록" width="300"> | <img src="docs/images/readme/08-saved-detail.png" alt="저장한 이야기 상세 하단" width="300"> |
| 현재 채팅방에 저장한 이야기를 최근 저장순으로 보여 줍니다.                            | 저장 당시 그대로 다시 감상하고(AI 재호출 없음) 복사하거나, 확인 창(M-02)을 거쳐 삭제합니다.  |

## 개발 순서

| Phase | 이름                          | 내용                                                                         | 상태    |
| ----- | ----------------------------- | ---------------------------------------------------------------------------- | ------- |
| 01    | Project Initialization        | 프로젝트 초기 세팅, 공통 개발 환경                                           | 완료    |
| 02    | UI Markup & Component         | Figma 기반 마크업, 디자인 토큰, 공통 컴포넌트, Mock Data, 화면 상태·인터랙션 | 완료    |
| 03    | Zeta Integration & Collection | 채팅방 인식, iframe 통신, 자동 스크롤, 대화 수집·검증                        | 완료    |
| 04    | Gemini & Server Integration   | NestJS 생성 API, Gemini 연동, 프롬프트, 구조화 응답 검증                     | 완료    |
| 05    | Feature Integration           | 실제 데이터 연결, 생성 상태, 복사, 로컬 저장·조회·삭제                       | 완료    |
| 06    | QA & UI Refinement            | 실제 환경 테스트, 오류·예외 처리, 디자인 보완                                | 완료    |
| 07    | Submission                    | 최종 README, 설치·실행 방법, 프로덕션 빌드, 시연 자료                        | 진행 중 |

## 기술 스택

| 영역          | 기술                                                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo      | Turborepo 2.11 · pnpm 9 workspace                                                                                                        |
| Extension     | WXT 0.21 (Vite 8) · React 19 · TypeScript 6.0 · Chrome MV3 (Side Panel · Content Script · Service Worker)                                |
| UI            | Tailwind CSS 4.3 · shadcn/ui (Radix UI) · CVA · clsx + tailwind-merge · Lucide React · Sonner · React DayPicker 10 · Pretendard Variable |
| 상태·데이터   | TanStack Query 5 (생성 요청·저장 목록) · React state (화면 전환, 라우터 없음) · chrome.storage.local (저장한 이야기)                     |
| Backend       | NestJS 12 (ESM, Express) · DB 없음                                                                                                       |
| AI            | Google Gemini API (`@google/genai` 3.7, 기본 모델 `gemini-3.8-flash`, JSON 구조화 응답) — 서버에서만 호출                                |
| Validation    | Zod 4 (`packages/shared`의 Schema를 Extension과 Server가 함께 사용)                                                                      |
| Test          | Vitest 4 (Extension: happy-dom · Server: Supertest e2e)                                                                                  |
| Lint / Format | Biome 2.6 · husky (pre-commit, commit-msg)                                                                                               |

사용하지 않는 것: Next.js, CSS-in-JS, ESLint/Prettier, IndexedDB, ORM/DB, 인증 라이브러리, 전역 상태 라이브러리.

## 프로젝트 구조

```text
.
├── apps/
│   ├── extension/                       # @previously-on/extension (WXT + React)
│   │   ├── entrypoints/
│   │   │   ├── background.ts            # 툴바 클릭 → Side Panel 열기
│   │   │   ├── sidepanel/               # index.html · main.tsx · App.tsx (개발 빌드에서만 DEV 화면 메뉴)
│   │   │   ├── zeta-page.content.ts     # 제타 페이지: 채팅방 경로·채팅 iframe 식별 정보만 읽음
│   │   │   └── chat-frame.content.ts    # 제타 채팅 iframe: 채팅방 인식 정보, 자동 스크롤 수집
│   │   ├── features/
│   │   │   ├── navigation/              # LiveApp(화면 상태·흐름) · ScreenView(화면 렌더링)
│   │   │   ├── entry/                   # S-01 서비스 진입 상태
│   │   │   ├── home/                    # S-02·S-03 공통 레이아웃(현재 플롯, 탭)
│   │   │   ├── range/                   # 범위 선택·날짜 달력·유효성 검사
│   │   │   ├── generation/              # S-05 생성 진행·오류 화면과 문구
│   │   │   ├── recap/                   # 생성 작업, 이야기 콘텐츠(S-06·S-07 공통), 복사, 오류 코드
│   │   │   ├── saved/                   # 저장한 이야기 목록·카드, 조회·저장·삭제 Query
│   │   │   ├── room/                    # 채팅방 인식 상태 타입
│   │   │   ├── zeta/                    # 제타 URL·iframe 식별, Content Script 통신, 채팅방 인식
│   │   │   │   └── collect/             # 수집 세션·자동 스크롤·메시지 파싱·날짜 필터·완료 판정·서버 입력 변환
│   │   │   └── dev-tools/               # 개발 빌드 전용(서버 연결·제타 연결·수집 진단). 프로덕션 번들에서 제거
│   │   ├── components/
│   │   │   ├── ui/                      # shadcn/ui (alert-dialog, button, calendar, popover, radio-group, sonner, tabs 등)
│   │   │   └── common/                  # 헤더·패널 레이아웃·확인 대화상자·상태 화면·로고·로딩 일러스트
│   │   ├── hooks/                       # useActiveRoom(현재 탭 채팅방 인식) · useCollectionSession
│   │   ├── repositories/                # chrome.storage.local 접근(채팅방별 저장한 이야기)
│   │   ├── lib/                         # API Client · Query Client · Toast · config · cn · zod-config(jitless)
│   │   ├── mocks/                       # 개발 화면 미리보기·테스트용 Mock (Shared Schema 호환)
│   │   ├── styles/globals.css           # Tailwind v4 · Semantic Token(다크 테마) · @font-face
│   │   ├── assets/                      # Pretendard Variable 폰트 · 로고·로딩 SVG
│   │   ├── public/icon/
│   │   └── wxt.config.ts                # Manifest(sidePanel·storage 권한, host_permissions)
│   └── server/                          # @previously-on/server (NestJS)
│       ├── src/
│       │   ├── main.ts · app.module.ts · app-setup.ts   # 127.0.0.1 바인딩, Body 크기 제한
│       │   ├── config/                  # .env 로드 + Zod 검증
│       │   ├── health/                  # GET /health
│       │   ├── recaps/                  # POST /api/recaps/generate: 프롬프트, Gemini 호출·응답 검증, 요청량 제한
│       │   └── common/                  # 오류 응답 필터 ({ code, message })
│       ├── scripts/eval-recap.eval.ts   # 실제 Gemini 프롬프트 평가 (수동 실행 전용, pnpm test 제외)
│       └── test/                        # e2e (health, recaps) · 가상 fixture
├── packages/
│   └── shared/                          # @previously-on/shared (Zod Schema + z.infer 타입)
│       └── src/                         # health · recap/(api, message, range, content, stored, limits, text)
├── docs/
│   ├── functional-specification.md      # 기능명세서 v3.0 (MVP Final)
│   ├── recap-technical-specification.md # 기술 명세(수집·완료 판정·Schema·Gemini)와 Chrome 검증 결과
│   └── images/readme/                   # README 화면 미리보기 스크린샷
├── .claude/skills/commit/               # Claude Code 커밋 스킬
├── .husky/                              # pre-commit (Biome) · commit-msg
├── biome.json · turbo.json · pnpm-workspace.yaml · package.json
└── CLAUDE.md
```

## 시스템 아키텍처

```text
┌──────────────────────────── Chrome ────────────────────────────┐
│ 제타 탭 (zeta-ai.io)                                           │
│  ├ zeta-page content script   채팅방 경로 · 채팅 iframe 식별    │
│  └ 채팅 iframe (frame.pingpong.ai)                              │
│     └ chat-frame content script   채팅방 인식 · 자동 스크롤 수집 │
│              ▲ tabs.sendMessage / Port (직접 통신)              │
│ Side Panel (React)                                             │      HTTP      ┌──────────────┐     ┌────────────┐
│  ├ 범위 선택 · 완료 판정 · 결과 화면 ─────────────────────────────┼───────────────▶│ NestJS       │────▶│ Gemini API │
│  └ chrome.storage.local (저장한 이야기)                         │                │ 127.0.0.1    │     └────────────┘
│ Background Service Worker (아이콘 클릭 → Side Panel 열기)       │                │ API Key 보관  │
└────────────────────────────────────────────────────────────────┘                └──────────────┘
                 └──────── @previously-on/shared (Zod Schema · API Contract) ────────┘
```

### 생성 흐름

1. Side Panel이 현재 탭의 제타 채팅방과 채팅 iframe을 인식합니다(DOM만 읽고 제타 내부 API·인증정보는 쓰지 않음).
2. 생성을 누르면 chat-frame content script가 채팅창을 위로 자동 스크롤하며 선택한 범위의 메시지를 모읍니다. 끝나면 원래 스크롤 위치로 돌립니다.
3. 시작·끝 경계, 화면 사이 빈틈, 메시지 순서, 파싱, 날짜를 근거로 **COMPLETE / INCOMPLETE / UNKNOWN**을 판정합니다. **COMPLETE일 때만** 서버에 생성을 요청합니다.
4. 서버는 입력을 Zod로 검증하고 크기·요청량을 제한한 뒤 Gemini에 구조화 JSON 응답을 요청하고, 응답을 다시 Zod로 검증해 돌려줍니다.
5. 생성 중 채팅방이 바뀌거나 취소하면 작업을 멈추고 늦게 온 응답은 버립니다.

- **Local First**: 서버는 로컬(127.0.0.1)에서만 실행합니다. Gemini API Key는 서버에만 두고 Extension에는 넣지 않습니다.

## 요구 환경

| 항목    | 버전                                                                  |
| ------- | --------------------------------------------------------------------- |
| Node.js | `>=22.12` (개발·검증: **24.9.0**, Node 24 LTS 권장, `.nvmrc`=24)      |
| pnpm    | **9.4.0** (`packageManager` 필드). Corepack 사용 시 `corepack enable` |
| Chrome  | **116 이상** (`sidePanel.setPanelBehavior`). 검증: Chrome 158         |
| OS      | macOS에서 검증                                                        |

## 빠르게 실행하기

저장소를 받아 **서버와 Extension을 직접 빌드**해 실행합니다. Gemini API Key를 Extension에 넣지 않기 위해 생성 요청은 반드시 로컬 NestJS 서버를 거치므로, **서버를 함께 실행해야** 지난 이야기를 만들 수 있습니다. 필요한 버전은 [요구 환경](#요구-환경)을 참고하세요.

> **Gemini API Key는 직접 발급해 넣어 주세요.** 키는 서버에만 두는 비밀값이라 저장소와 Extension에는 들어 있지 않습니다.
> [Google AI Studio](https://aistudio.google.com/apikey)에서 Google 계정으로 로그인한 뒤 **Create API key**로 만들 수 있으며, 무료 등급으로도 동작을 확인할 수 있습니다.

1. 저장소 받기와 의존성 설치

   ```bash
   git clone https://github.com/cindy-chaewon/chrome-extension.git
   cd chrome-extension
   pnpm install
   ```
2. 환경변수 파일 만들기

   `.env` 파일은 **두 개** 필요합니다. 저장소에 있는 예시 파일(`.env.example`)을 복사해 만듭니다. 저장소 최상위 폴더(`chrome-extension/`)에서 실행하세요.

   ```bash
   cp apps/server/.env.example apps/server/.env
   cp apps/extension/.env.example apps/extension/.env
   ```

   | 파일                  | 할 일                                       |
   | --------------------- | ------------------------------------------- |
   | `apps/server/.env`    | **Gemini API Key를 한 줄 입력** (필수)      |
   | `apps/extension/.env` | 수정할 것 없음 (서버 주소가 이미 들어 있음) |

   `apps/server/.env`를 편집기로 열고, `GEMINI_API_KEY=` 뒤에 발급받은 키를 **따옴표 없이** 붙여 넣은 뒤 저장합니다. 나머지 줄은 그대로 두면 됩니다.

   ```dotenv
   GEMINI_API_KEY=여기에_발급받은_키를_붙여_넣기
   ```

   - `.env`는 Git에 올라가지 않는 파일이라 키가 저장소에 남지 않습니다.
   - `.env`는 점(`.`)으로 시작하는 숨김 파일이라 macOS Finder에서는 `Cmd + Shift + .`를 눌러야 보입니다. VS Code 같은 편집기에서는 바로 보입니다.
3. 빌드와 서버 실행 (127.0.0.1:3000)

   ```bash
   pnpm build          # shared → extension(apps/extension/.output/chrome-mv3) · server(apps/server/dist)
   pnpm start:server   # 로그에 "Gemini configured"가 보이면 준비 완료
   ```

   다른 터미널에서 `curl http://127.0.0.1:3000/health` → `{"status":"ok","service":"previously-on-server"}`
4. Extension 설치: Chrome `chrome://extensions` → 오른쪽 위 **개발자 모드** 켜기 → **압축해제된 확장 프로그램을 로드합니다** → `apps/extension/.output/chrome-mv3` 폴더 선택
   (같은 Chrome에 이전에 로드한 PREVIOUSLY ON이 있으면 꺼 두세요.)
5. [제타](https://zeta-ai.io) 채팅방을 연 상태에서 툴바의 **PREVIOUSLY ON** 아이콘 클릭 → Side Panel에서 범위를 고르고 **지난 이야기 만들기**

- 선택한 대화는 Google Gemini로 전송됩니다. 개인정보·민감정보가 없는 테스트용 채팅방으로 확인해 주세요([데이터와 개인정보](#데이터와-개인정보)).
- 확인을 마치면 서버 터미널에서 `Ctrl+C`로 종료합니다.

### 더 간단하게: 개발 모드로 실행

1~2단계 후 3~4단계 대신 `pnpm dev` 한 줄로도 확인할 수 있습니다. 서버(127.0.0.1:3000)와 Extension을 함께 띄우고, **개발용 Chrome 창을 자동으로 열어 Extension까지 설치**합니다.

- 개발용 Chrome은 평소 Chrome과 분리된 새 프로필이라, 그 창에서 제타에 **다시 로그인**해야 합니다.
- 개발 빌드라 Side Panel 위쪽에 DEV 메뉴(연결 확인, 수집 진단, Mock 화면 미리보기)가 함께 보입니다. 실제 사용자 화면은 위의 빌드 방식으로 확인하세요.
- 종료는 터미널에서 `Ctrl+C`. 자세한 내용은 [개발 환경에서 시작하기](#개발-환경에서-시작하기)를 참고하세요.

### 문제가 생기면

| 상황                                        | 확인할 것                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API Key 없이 실행                           | 서버·Extension은 실행되고 채팅방 인식, 범위 선택, 대화 자동 수집까지 동작합니다. 생성 요청 단계에서 "일시적인 문제가 생겼어요." 화면이 나옵니다. 서버 로그에 `Gemini NOT configured`가 보이면 키가 비어 있는 것입니다.                                                                                             |
| 키를 넣었는데도 "일시적인 문제가 생겼어요." | Gemini가 잠시 과부하(503)일 때도 이 화면이 나오니 먼저 잠시 뒤 다시 시도해 보세요. 계속되면 키가 잘못됐거나 모델을 쓸 수 없는 경우입니다. 키를 다시 확인하고, 기본 모델 `gemini-3.8-flash`를 그 키에서 쓸 수 없으면 `apps/server/.env`의 `GEMINI_MODEL`을 사용 가능한 Gemini 모델로 바꾸고 서버를 다시 실행하세요. |
| "지금은 이야기를 만들 수 없어요." 화면      | 서버는 동시 1건·분당 5건까지만 생성합니다. 무료 키의 Gemini 사용량 한도에 걸려도 같은 화면이 나옵니다. 잠시 뒤 다시 시도하세요.                                                                                                                                                                                    |
| 결과를 먼저 보고 싶을 때                    | 위 [화면 미리보기](#화면-미리보기)에 실제 생성 결과 화면이 있습니다.                                                                                                                                                                                                                                               |

## 개발 환경에서 시작하기

### 1. 설치

```bash
pnpm install
```

### 2. 환경변수

```bash
cp apps/server/.env.example apps/server/.env
cp apps/extension/.env.example apps/extension/.env
```

| 파일                  | 변수                          | 기본값                  | 설명                                                                               |
| --------------------- | ----------------------------- | ----------------------- | ---------------------------------------------------------------------------------- |
| `apps/server/.env`    | `HOST`                        | `127.0.0.1`             | Loopback 바인딩 (외부 네트워크 비노출)                                             |
|                       | `PORT`                        | `3000`                  |                                                                                    |
|                       | `GEMINI_API_KEY`              | (비움)                  | **서버 전용 비밀값**. 비어 있으면 생성 요청만 `INTERNAL_ERROR`                     |
|                       | `GEMINI_MODEL`                | `gemini-3.8-flash`      | 고정(stable) 모델 버전                                                             |
|                       | `GEMINI_TIMEOUT_MS`           | `120000`                | 넘으면 `PROVIDER_TIMEOUT`                                                          |
|                       | `RECAP_RATE_LIMIT_PER_MINUTE` | `5`                     | 서버 전체 분당 생성 상한(동시 생성 1건). 넘으면 `RATE_LIMITED`                     |
| `apps/extension/.env` | `WXT_PUBLIC_API_BASE_URL`     | `http://127.0.0.1:3000` | 공개 값(빌드 결과물에 포함). Manifest host_permissions가 이 origin으로 자동 생성됨 |

- 실제 `.env`는 Git에서 제외됩니다. `WXT_PUBLIC_*`에는 절대 비밀정보를 넣지 마세요.
- 서버 `.env`가 없으면 기본값으로 실행되고, 셸에서 지정한 환경변수가 `.env`보다 우선합니다.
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
1. 제타 채팅방에서 아이콘 클릭 → 오른쪽에 Side Panel이 열림
1. 개발 빌드에서는 패널 위쪽에 DEV 메뉴(서버·제타 연결 확인, 수집 진단, Mock 화면 미리보기)가 함께 보입니다. 프로덕션 빌드에는 포함되지 않습니다.

## 프로덕션 빌드

```bash
pnpm build              # 전체 (shared → extension, server)
pnpm build:extension    # → apps/extension/.output/chrome-mv3/
pnpm build:server       # → apps/server/dist/ (Extension은 빌드하지 않음)
pnpm start:server       # node apps/server/dist/main.js (127.0.0.1:3000)
pnpm zip:extension      # → apps/extension/.output/previously-on-1.0.0-chrome.zip
```

빌드한 Extension을 일반 Chrome에 설치하는 방법은 [빠르게 실행하기](#빠르게-실행하기) 4번을 따르세요.

## 데이터와 개인정보

- **수집**: 사용자가 생성을 눌렀을 때만, 현재 채팅방의 선택한 범위를 화면(DOM)에서 읽습니다. 제타 내부 API, 인증 토큰, 쿠키는 쓰지 않습니다.
- **전송**: 선택 범위의 대화 본문(화자·지문·대사 구조)만 자체 서버를 거쳐 Google Gemini로 보냅니다. Room ID, 메시지 ID, 시각, 계정 정보는 보내지 않습니다. Gemini API Key는 서버에만 둡니다.
- **서버**: DB가 없고 대화 원문과 생성 결과를 저장하거나 로그에 남기지 않습니다(로그에는 처리 시간·글자 수·토큰 수 같은 통계만).
- **저장**: 사용자가 저장하기를 누른 지난 이야기만 브라우저의 chrome.storage.local에 채팅방별로 둡니다. 원본 대화는 저장하지 않습니다.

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

- 테스트는 세 패키지 모두 Vitest로 작성했습니다(v1.0.0 기준 320개: extension 159 · shared 101 · server 60). 자동 테스트는 실제 Gemini를 호출하지 않습니다.
  - **extension**: 메시지 파싱(happy-dom)·자동 스크롤 수집(가짜 가상 스크롤)·날짜 필터·완료 판정, 범위 선택, 생성 작업 취소·무효화, API Client, 저장소, 복사 문구
  - **shared**: Schema 검증 규칙(날짜·범위, 콘텐츠 길이·개수, 저장 시각, 입력 글자 수)
  - **server**: Gemini 응답 매핑·검증, 요청량 제한, Service, e2e(`/health`, `/api/recaps/generate`: Body 크기·입력량·오류 응답·취소)
- 실제 Gemini 프롬프트 평가는 가상 fixture로 수동 실행만 합니다: `pnpm --filter @previously-on/server eval:recap` (API Key 필요, `pnpm test`에서 제외)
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

## 문서

- [docs/functional-specification.md](docs/functional-specification.md): 기능명세서 v3.0 (제품 기능·동작 기준)
- [Figma 최종 디자인과 Screen Flow](https://www.figma.com/design/LczkpQb3LBJxet1Ts7MLDi/%EC%A0%9C%ED%83%80): 시각적 디자인·화면 상태·인터랙션 기준 (접근 권한 필요)
- [docs/recap-technical-specification.md](docs/recap-technical-specification.md): 기술 명세(v1.0.0 기준). 제타 DOM 관찰, 수집 알고리즘·완료 판정, Shared Schema, Gemini 구조화 응답, Chrome 검증 결과
- [CLAUDE.md](CLAUDE.md): AI 협업 규칙과 프로젝트 규칙
