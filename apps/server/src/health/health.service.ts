import { Injectable } from '@nestjs/common';
import {
  HEALTH_SERVICE_NAME,
  type HealthResponse,
  HealthResponseSchema,
} from '@previously-on/shared';

@Injectable()
export class HealthService {
  /**
   * 서버 프로세스 상태만 반환한다. 외부 API(Gemini)는 호출하지 않으며 환경변수 등 내부 정보를 포함하지 않는다.
   * 응답은 Shared Schema로 검증해 Extension과의 계약을 보장한다.
   */
  getHealth(): HealthResponse {
    return HealthResponseSchema.parse({ status: 'ok', service: HEALTH_SERVICE_NAME });
  }
}
