# PREVIOUSLY ON

> 내가 만들어 온 이야기를 다시 만나다.

**PREVIOUSLY ON**은 제타(zeta)에서 사용자와 캐릭터가 함께 만들어 온 이야기를 한 편의 에피소드로 재구성하는 **제타 웹 전용 Chrome Extension (Side Panel)** 입니다.

지난 이야기의 흐름과 감정선을 다시 감상하고, 마음에 드는 이야기를 저장해 언제든 다시 만나볼 수 있습니다.

## 주요 기능과 화면

> ▶️ **[데모 영상 보기 (Notion)](https://app.notion.com/p/42d24a83f15f80f29a87fedf56a3a452)**: 채팅방 인식부터 자동 수집, 지난 이야기 생성, 저장·복사까지 전체 흐름을 볼 수 있습니다.

| 1. 서비스 진입 (S-01)                                                                                                                                                                        | 2. 지난 이야기 만들기 (S-02)                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| <img src="docs/images/readme/01-entry.png" alt="제타 채팅방이 아닐 때의 서비스 진입 화면" width="300">                                                                                       | <img src="docs/images/readme/02-create.png" alt="처음부터 지금까지 범위를 선택한 만들기 화면" width="300">                                                   |
| 제타 채팅방이 아니면 안내와 제타 이동 버튼을 보여 줍니다. 채팅방이면 채팅방과 플롯을 자동 인식해(인식 중 로딩, 실패 시 다시 시도) 메인으로 이동하고, 탭이나 채팅방이 바뀌면 다시 인식합니다. | 현재 플롯 제목을 보여 주고 "처음부터 지금까지"를 기본 범위로 선택합니다. 유효한 범위일 때만 생성 버튼이 켜지고, 버튼 아래에 Google Gemini 전달을 안내합니다. |

| 3. 직접 날짜 선택 (S-02)                                                                                       | 4. 생성 진행 (S-05)                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/images/readme/03-date-range.png" alt="직접 날짜 선택 달력" width="300">                         | <img src="docs/images/readme/04-generating.png" alt="생성 진행 화면" width="300">                                                                                                                                                      |
| 시작일과 종료일을 고릅니다. 미래 날짜와 순서 오류를 막고, 최초 플레이일을 확인한 경우 그 이전 날짜도 막습니다. | 채팅창을 자동으로 스크롤해 대화를 모으고 검증한 뒤 지난 이야기를 만듭니다. 일러스트 애니메이션과 약 3초 간격 순환 문구를 보여 주고, 언제든 취소할 수 있습니다. 오류가 나면 유형에 맞게 다시 시도·범위 다시 선택·돌아가기를 안내합니다. |

| 5. 새로 생성한 이야기 (S-06)                                                                                                                                                                            | 6. 저장 완료                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/images/readme/05-result.png" alt="생성된 지난 이야기 화면" width="300">                                                                                                                  | <img src="docs/images/readme/06-saved-toast.png" alt="저장 완료 Toast와 보러 가기 버튼" width="300">                                                                             |
| 에피소드 제목, 한눈에 보는 지난 이야기, 우리의 지난 이야기, 맞춤형 콘텐츠, 아직 끝나지 않은 이야기를 보여 줍니다. 복사하기로 전체를 글로 복사할 수 있고, 저장하지 않고 나가면 확인 창(M-03)을 띄웁니다. | 저장하면 화면을 그대로 두고 Toast를 띄우며, 저장하기 버튼이 "보러 가기"로 바뀝니다(중복 저장 불가). 저장 공간이 부족하면 저장 불가를 안내하고 감상·복사는 그대로 쓸 수 있습니다. |

| 7. 저장한 이야기 (S-03)                                                                                                               | 8. 저장한 이야기 상세 (S-07)                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <img src="docs/images/readme/07-saved-list.png" alt="저장한 이야기 목록" width="300">                                                 | <img src="docs/images/readme/08-saved-detail.png" alt="저장한 이야기 상세 하단" width="300"> |
| 현재 채팅방에 저장한 이야기를 최근 저장순으로 보여 줍니다. 불러오는 동안 Skeleton, 빈 목록 안내, 조회 실패 시 다시 시도를 제공합니다. | 저장 당시 그대로 다시 감상하고(AI 재호출 없음) 복사하거나, 확인 창(M-02)을 거쳐 삭제합니다.  |

전체 기능과 제외 목록은 [기능명세서](docs/functional-specification.md)를 참고하세요.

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
│   ├── DECISIONS.md                     # 설계 결정 기록(D-01~D-33)
│   └── images/readme/                   # README 화면 미리보기 스크린샷
├── .claude/skills/commit/               # Claude Code 커밋 스킬
├── .husky/                              # pre-commit (Biome) · commit-msg
├── biome.json · turbo.json · pnpm-workspace.yaml · package.json
└── CLAUDE.md
```

## 시스템 아키텍처

<p align="center">
  <img src="docs/images/readme/architecture.png" alt="PREVIOUSLY ON 시스템 아키텍처: 제타 탭의 Page Script·Chat Frame Script와 Side Panel이 직접 통신하고, Side Panel이 Local Server(NestJS)를 거쳐 Gemini API로 지난 이야기를 생성한다. 저장한 이야기는 chrome.storage에 두고, Extension과 서버는 shared Zod Schema를 함께 쓴다." width="800">
</p>

### 생성 흐름

1. **채팅방 인식**: Page Script와 Chat Frame Script가 현재 채팅방과 플롯을 Side Panel에 알려 줍니다.
2. **자동 스크롤 수집**: Chat Frame Script가 채팅창을 스크롤하며 선택한 범위의 대화를 모읍니다.
3. **완료 판정**: Side Panel이 빠진 메시지가 없는지 확인하고, **COMPLETE일 때만** 대화 본문을 보냅니다.
4. **이야기 생성**: Local Server가 요청을 검증하고 Gemini로 지난 이야기를 만든 뒤, 응답을 다시 검증합니다.
5. **감상과 저장**: Side Panel이 결과를 보여 주고, 사용자가 저장할 때만 chrome.storage에 둡니다.

## 설치와 실행

저장소를 받아 **로컬 서버와 Extension을 함께 실행**합니다.

### 1. 준비물

| 항목           | 버전·설명                                                                                                                                |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js        | `>=22.12` (Node 24 LTS 권장, `.nvmrc`=24. 검증: 24.9.0)                                                                                  |
| pnpm           | **9.4.0** (`corepack enable`이면 `packageManager` 필드 버전이 자동 사용됨)                                                               |
| Chrome         | **116 이상** (검증: Chrome 158, macOS)                                                                                                   |
| Gemini API Key | [Google AI Studio](https://aistudio.google.com/apikey)에서 Google 계정으로 **Create API key**. 무료 등급으로도 동작을 확인할 수 있습니다 |

API Key는 서버에만 두는 비밀값이라 저장소와 Extension에는 들어 있지 않습니다. 직접 발급해 아래 3단계에서 넣어 주세요.

### 2. 저장소 받기와 의존성 설치

```bash
git clone https://github.com/cindy-chaewon/chrome-extension.git
cd chrome-extension
pnpm install
```

### 3. 환경변수 파일 만들기

`.env` 파일은 **두 개** 필요합니다. 저장소 최상위 폴더(`chrome-extension/`)에서 예시 파일을 복사합니다.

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

<details>
<summary>환경변수 전체 목록</summary>

| 파일                  | 변수                          | 기본값                  | 설명                                                                               |
| --------------------- | ----------------------------- | ----------------------- | ---------------------------------------------------------------------------------- |
| `apps/server/.env`    | `HOST`                        | `127.0.0.1`             | Loopback 바인딩 (외부 네트워크 비노출)                                             |
|                       | `PORT`                        | `3000`                  |                                                                                    |
|                       | `GEMINI_API_KEY`              | (비움)                  | **서버 전용 비밀값**. 비어 있으면 생성 요청만 `INTERNAL_ERROR`                     |
|                       | `GEMINI_MODEL`                | `gemini-3.8-flash`      | 고정(stable) 모델 버전                                                             |
|                       | `GEMINI_TIMEOUT_MS`           | `120000`                | 넘으면 `PROVIDER_TIMEOUT`                                                          |
|                       | `RECAP_RATE_LIMIT_PER_MINUTE` | `5`                     | 서버 전체 분당 생성 상한(동시 생성 1건). 넘으면 `RATE_LIMITED`                     |
| `apps/extension/.env` | `WXT_PUBLIC_API_BASE_URL`     | `http://127.0.0.1:3000` | 공개 값(빌드 결과물에 포함). Manifest host_permissions가 이 origin으로 자동 생성됨 |

- `WXT_PUBLIC_*`에는 절대 비밀정보를 넣지 마세요.
- 셸에서 지정한 환경변수가 `.env`보다 우선합니다.
- Extension `.env`가 없으면 `dev`/`build`가 안내 메시지와 함께 실패합니다.

</details>

### 4. 실행하기 (둘 중 하나)

#### 방법 A. 빌드해서 실행 (권장: 실제 사용자 화면)

1. 빌드하고 서버를 켭니다. 이 터미널은 확인이 끝날 때까지 켜 둡니다.

   ```bash
   pnpm build          # shared → extension(apps/extension/.output/chrome-mv3) · server(apps/server/dist)
   pnpm start:server   # 127.0.0.1:3000. 로그에 "Gemini configured"가 보이면 준비 완료
   ```

2. 평소 쓰는 Chrome에 Extension을 설치합니다.
   1. 주소창에 `chrome://extensions` 입력 → 오른쪽 위 **개발자 모드** 켜기
   2. 왼쪽 위 **압축해제된 확장 프로그램을 로드합니다** → `apps/extension/.output/chrome-mv3` 폴더 선택
      (폴더 선택 창에서 `Cmd + Shift + G`를 누르고 경로를 붙여 넣으면 숨김 폴더 `.output`도 바로 열립니다)
   3. 툴바의 퍼즐 아이콘 → **PREVIOUSLY ON** 옆 핀을 눌러 고정
   - 같은 Chrome에 예전에 로드한 PREVIOUSLY ON이 있으면 꺼 두세요.

#### 방법 B. 개발 모드로 실행 (명령 하나로 빠르게)

```bash
pnpm dev   # Shared watch + NestJS(127.0.0.1:3000) + WXT dev. 개발용 Chrome 창이 열리고 Extension이 자동 설치됨
```

- 개발용 Chrome은 평소 Chrome과 분리된 프로필(`apps/extension/.wxt/chrome-data`)이라, 그 창에서 제타에 **다시 로그인**해야 합니다. 다시 실행해도 로그인 상태와 저장한 이야기는 유지됩니다.
- 개발 빌드라 Side Panel 위쪽에 DEV 메뉴(연결 확인, 수집 진단, Mock 화면 미리보기)가 함께 보입니다.
- 그 창에서 Extension을 수동으로 새로고침하려면 `chrome://extensions`의 **개발자 모드**를 켜 두어야 합니다.
- 서버만, Extension만 띄우려면 `pnpm dev:server`, `pnpm dev:extension`을 씁니다.

### 5. 사용하기

1. [제타](https://zeta-ai.io) 채팅방을 엽니다. Extension 설치 전에 열려 있던 탭이면 **새로고침**해 주세요.
2. 툴바의 **PREVIOUSLY ON** 아이콘을 누르면 오른쪽에 Side Panel이 열립니다.
3. 범위를 고르고 **지난 이야기 만들기**를 누릅니다.
4. 확인을 마치면 서버(또는 `pnpm dev`) 터미널에서 `Ctrl+C`로 종료합니다.

### 문제가 생기면

| 상황                                        | 확인할 것                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "플롯을 찾지 못했어요." 화면                | 채팅방 탭을 **새로고침**한 뒤 다시 시도하세요. Chrome은 Extension을 설치하기 전에 열려 있던 탭에는 스크립트를 넣지 않습니다.                                                                                                                                                                                       |
| API Key 없이 실행                           | 서버·Extension은 실행되고 채팅방 인식, 범위 선택, 대화 자동 수집까지 동작합니다. 생성 요청 단계에서 "일시적인 문제가 생겼어요." 화면이 나옵니다. 서버 로그에 `Gemini NOT configured`가 보이면 키가 비어 있는 것입니다.                                                                                             |
| 키를 넣었는데도 "일시적인 문제가 생겼어요." | Gemini가 잠시 과부하(503)일 때도 이 화면이 나오니 먼저 잠시 뒤 다시 시도해 보세요. 계속되면 키가 잘못됐거나 모델을 쓸 수 없는 경우입니다. 키를 다시 확인하고, 기본 모델 `gemini-3.8-flash`를 그 키에서 쓸 수 없으면 `apps/server/.env`의 `GEMINI_MODEL`을 사용 가능한 Gemini 모델로 바꾸고 서버를 다시 실행하세요. |
| "지금은 이야기를 만들 수 없어요." 화면      | 서버는 동시 1건·분당 5건까지만 생성합니다. 무료 키의 Gemini 사용량 한도에 걸려도 같은 화면이 나옵니다. 잠시 뒤 다시 시도하세요.                                                                                                                                                                                    |
| 결과를 먼저 보고 싶을 때                    | 위 [주요 기능과 화면](#주요-기능과-화면)에 데모 영상과 실제 생성 결과 화면이 있습니다.                                                                                                                                                                                                                             |

<details>
<summary>그 밖의 빌드 명령</summary>

```bash
pnpm build:extension    # Extension만 → apps/extension/.output/chrome-mv3/
pnpm build:server       # 서버만 → apps/server/dist/
pnpm zip:extension      # 배포용 ZIP → apps/extension/.output/previously-on-1.0.0-chrome.zip
```

</details>

## 데이터와 개인정보

- **수집**: 생성을 눌렀을 때만 현재 채팅방의 선택한 범위를 화면(DOM)에서 읽습니다. 제타 내부 API·인증 토큰·쿠키는 쓰지 않습니다.
- **전송**: 대화 본문만 서버를 거쳐 Gemini로 보내고, Room ID·메시지 ID·시각·계정 정보는 보내지 않습니다.
- **서버**: DB가 없으며 대화 원문과 생성 결과를 저장하거나 로그에 남기지 않습니다.
- **저장**: 사용자가 저장한 지난 이야기만 chrome.storage.local에 둡니다. 원본 대화는 저장하지 않습니다.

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
  - **extension**: 제타 화면 파싱, 자동 스크롤 수집, 날짜 필터와 완료 판정, 생성 취소·무효화, 저장소, 복사
  - **shared**: 요청·응답·저장 데이터의 Schema 검증 규칙
  - **server**: Gemini 응답 검증과 오류 매핑, 요청량 제한, API e2e(입력 크기 제한, 오류 응답, 취소)
- 실제 Gemini 프롬프트 평가는 가상 fixture로 수동 실행만 합니다: `pnpm --filter @previously-on/server eval:recap` (API Key 필요, `pnpm test`에서 제외)
- VSCode: 추천 확장(Biome, Tailwind CSS IntelliSense)을 설치하면 저장 시 포맷, import 정렬, 안전한 자동 수정이 적용됩니다.

## 문서

- [docs/functional-specification.md](docs/functional-specification.md): 기능명세서 v3.0 (제품 기능·동작 기준)
- [Figma 최종 디자인과 Screen Flow](https://www.figma.com/design/LczkpQb3LBJxet1Ts7MLDi/%EC%A0%9C%ED%83%80): 시각적 디자인·화면 상태·인터랙션 기준
- [docs/recap-technical-specification.md](docs/recap-technical-specification.md): 기술 명세(v1.0.0 기준). 제타 DOM 관찰, 수집 알고리즘·완료 판정, Shared Schema, Gemini 구조화 응답, Chrome 검증 결과
- [docs/DECISIONS.md](docs/DECISIONS.md): 설계 결정 기록(D-01~D-33). 코드 주석과 문서의 D-번호가 가리키는 원문
- [CLAUDE.md](CLAUDE.md): AI 협업 규칙과 프로젝트 규칙
