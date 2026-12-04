import { z } from 'zod';

/** GET /health 응답의 service 식별자. 서버와 클라이언트가 같은 값을 사용한다. */
export const HEALTH_SERVICE_NAME = 'previously-on-server';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal(HEALTH_SERVICE_NAME),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
