import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/**
 * apps/server/.env 위치.
 * src/config/env.ts(개발)와 dist/config/env.js(프로덕션) 모두 두 단계 위가 apps/server이므로
 * 실행 방식과 관계없이 같은 파일을 읽는다.
 */
const ENV_FILE_PATH = fileURLToPath(new URL('../../.env', import.meta.url));

/**
 * 기본 Gemini 모델. 결과 재현성을 위해 `-latest` 별칭이 아닌 고정(stable) 버전을 쓴다.
 * 2026-12 공식 Models 문서 기준 Stable Flash 모델이며 무료 등급을 지원한다(DECISIONS D-28).
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

const ServerEnvSchema = z.object({
  // 기본값은 Loopback: 로컬 서버를 외부 네트워크에 노출하지 않는다.
  // 클라우드 배포 시에는 플랫폼 요구에 맞게 HOST=0.0.0.0, PORT=<플랫폼 값>으로 설정한다.
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  // 서버 전용 비밀값. 비어 있어도 서버는 시작하고(health 동작), 생성 요청만 INTERNAL_ERROR로 답한다.
  GEMINI_API_KEY: z.string().trim().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default(DEFAULT_GEMINI_MODEL),
  /** Gemini 호출 시간 제한(ms). 넘으면 PROVIDER_TIMEOUT */
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(300_000).default(120_000),
  /** 분당 생성 요청 상한 (서버 전체, 메모리 기준). 넘으면 RATE_LIMITED */
  RECAP_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(60).default(5),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

/**
 * .env 파일이 있으면 로드한 뒤 환경변수를 검증한다.
 * 이미 설정된 프로세스 환경변수(배포 플랫폼 등)는 .env보다 우선한다.
 * 오류 메시지에는 변수 이름과 규칙만 포함되며 값은 출력하지 않는다.
 */
export function loadServerEnv(): ServerEnv {
  if (existsSync(ENV_FILE_PATH)) {
    process.loadEnvFile(ENV_FILE_PATH);
  }

  const result = ServerEnvSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid server environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
