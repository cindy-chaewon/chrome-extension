import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/**
 * apps/server/.env 위치.
 * src/config/env.ts(개발)와 dist/config/env.js(프로덕션) 모두 두 단계 위가 apps/server이므로
 * 실행 방식과 관계없이 같은 파일을 읽는다.
 */
const ENV_FILE_PATH = fileURLToPath(new URL('../../.env', import.meta.url));

const ServerEnvSchema = z.object({
  // 기본값은 Loopback: 로컬 서버를 외부 네트워크에 노출하지 않는다.
  // 클라우드 배포 시에는 플랫폼 요구에 맞게 HOST=0.0.0.0, PORT=<플랫폼 값>으로 설정한다.
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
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
