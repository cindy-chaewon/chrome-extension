import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * HTTP JSON body 한도. Express 기본값(100KB)은 긴 대화에서 먼저 막히므로 명시한다.
 * 실측 약 760B/메시지(45개 = 34KB) 기준으로 1MB는 약 1,300개 메시지다.
 * 대화 글자 수 상한(MAX_RECAP_INPUT_CHARS)이 실제 입력량을 제한하고, 이 값은 그보다 넉넉한 HTTP 계층 상한이다.
 * 잠정값: Phase 04 실측 후 DECISIONS D-28에서 확정한다. 넘으면 413 → INPUT_TOO_LARGE.
 */
export const JSON_BODY_LIMIT = '1mb';

/** main.ts와 e2e 테스트가 같은 HTTP 설정을 쓰도록 한 곳에 둔다. 앱은 `bodyParser: false`로 만들어야 한다. */
export function configureApp(app: NestExpressApplication): void {
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });
  // CORS는 활성화하지 않는다: Extension은 manifest host_permissions로 요청하므로 CORS 헤더가 필요 없다.
}
