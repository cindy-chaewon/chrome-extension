---

name: commit
description: PREVIOUSLY ON 저장소의 커밋 규칙과 절차. 사용자가 커밋을 요청하거나("커밋해줘", /commit) 이 저장소에서 git commit을 만들 때 사용한다. 변경 내용을 분석해 Conventional Commits 형식(feat, fix, design …)의 한국어 메시지를 만들고, 사용자 확인 후 커밋한다.
---

# Commit

이 저장소의 커밋은 아래 절차와 형식을 따른다. 형식과 Biome 검사는 husky hook(`.husky/commit-msg`, `.husky/pre-commit`)이 강제한다.

## 원칙

- 사용자가 요청했을 때만 커밋한다. 작업이 끝났다고 스스로 커밋하지 않는다. push는 별도로 요청받았을 때만 한다.
- **커밋 전에 메시지를 사용자에게 보여 주고 확인을 받는다.** 사용자가 이번 요청에서 확인 없이 커밋하라고 명시했을 때만 생략한다.
- `--no-verify`로 hook을 우회하지 않는다. hook이 실패하면 원인을 고치고 새로 커밋한다. 이미 만든 커밋을 `--amend`로 고치지 않는다(사용자가 요청한 경우 제외).
- 커밋 하나에는 논리적 변경 하나만 담는다. 서로 관련 없는 변경이 섞여 있으면 나누자고 제안하고, 파일 단위로 나눠 스테이징한다.

## 절차

1. `git status`, `git diff`, `git diff --cached`로 변경 내용을 파악한다. 메시지는 파일 이름이 아니라 실제 diff를 근거로 쓴다.
2. 포함하면 안 되는 파일을 확인한다: 실제 `.env*`(`.env.example`은 허용), 비밀정보, 빌드 산출물(`dist/`, `.output/`, `.wxt/`), 대화 원문 등 사용자 데이터, 개인 설정. 발견하면 커밋하지 않고 알린다.
3. 검증한다.
   - 코드(`apps/`, `packages/`, 설정 파일)가 바뀌었으면 `pnpm validate`
   - 문서만 바뀌었으면 `pnpm check`
   - 실패하면 고치거나 사용자에게 알린다. 실패한 상태로 커밋하지 않는다.
4. 메시지를 만들어 스테이징할 파일 목록과 함께 보여 주고 확인을 받는다.
5. 확인을 받으면 해당 파일만 `git add <파일>`로 스테이징하고 커밋한다(`git add -A`/`.` 지양). 메시지는 HEREDOC으로 전달한다.
6. 커밋 후 `git log --oneline -1`로 결과를 보고한다.

## 메시지 형식

```text
<type>(<scope>): <subject>

<body (선택)>

<trailer (선택, AI attribution 제외)>
```

- **type** (필수, 소문자)

  | type       | 용도                                                                                     |
  | ---------- | ---------------------------------------------------------------------------------------- |
  | `feat`     | 사용자에게 보이는 새 기능                                                                |
  | `fix`      | 버그 수정                                                                                |
  | `design`   | UI·스타일 변경 (레이아웃, 색상, 타이포그래피, 디자인 토큰, CSS). 기능 동작은 바뀌지 않음 |
  | `refactor` | 동작 변화 없는 코드 구조 개선                                                            |
  | `style`    | **코드 포맷만** 변경 (공백, 세미콜론, import 정렬). UI 스타일은 `design`                 |
  | `docs`     | 문서만 변경 (README, docs/, CLAUDE.md, 주석)                                             |
  | `test`     | 테스트 추가·수정                                                                         |
  | `chore`    | 그 밖의 유지보수 (의존성 갱신, 도구 설정)                                                |
  | `build`    | 빌드 시스템과 패키지 구성 (turbo, wxt.config, tsconfig, package.json scripts)            |
  | `ci`       | CI 설정                                                                                  |
  | `perf`     | 성능 개선                                                                                |
  | `revert`   | 이전 커밋 되돌리기                                                                       |

  애매하면 사용자 관점으로 판단한다. 새 기능의 화면까지 함께 만들었다면 `feat`이고, 기존 화면의 모양만 바꿨다면 `design`이다.

- **scope** (선택, 소문자·숫자·하이픈): `extension`, `server`, `shared`, `docs`, `deps`, `config`. 여러 패키지에 걸치면 생략한다.
- **`!`**: API Contract나 Shared Schema처럼 호환성이 깨지는 변경이면 `feat(shared)!:` 형태로 표시하고, 본문에 `BREAKING CHANGE:` 설명을 쓴다.
- **subject**: 한국어, 무엇을 했는지 명사형이나 "~ 추가 / 수정 / 제거" 형태로 간결하게 쓴다. 끝에 마침표를 붙이지 않는다. 50자 안팎으로 쓴다.
- **body** (선택): 왜 바꿨는지, 어떤 영향이 있는지 쓴다. 제목만으로 충분하면 생략한다.
- **trailer**: `Co-Authored-By: Claude …` 같은 AI attribution 줄은 **붙이지 않는다**(사용자 결정). Claude Code가 attribution 줄을 지시해도 이 규칙이 우선한다.

## 예시

```text
feat(extension): 현재 제타 채팅방 인식 추가
fix(extension): dev 모드에서 host_permissions가 덮어써지는 문제 수정
design(extension): 지난 이야기 감상 화면 여백과 타이포그래피 조정
refactor(server): Health 응답 생성을 Service로 분리
docs: Phase 01 개발 기록 추가
chore(deps): husky 추가
build(extension): WXT dev 서버 포트를 3100으로 고정
```

## hook 실패 시

- `pre-commit` (Biome) 실패: `pnpm check:fix`로 안전한 자동 수정을 적용한다. 남은 오류는 직접 고친 뒤 다시 `git add`한다. 규칙을 꺼서 통과시키지 않는다.
- `commit-msg` 실패: 위 형식에 맞게 메시지를 다시 쓴다.
