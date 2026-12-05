import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { RecapErrorCode, RecapErrorResponse } from '@previously-on/shared';
import type { Response } from 'express';
import { RECAP_FAILURE_STATUS, RecapFailure } from '../recaps/recap-failure.js';

/**
 * 모든 오류를 공통 오류 응답 `{ code, message }`(RecapErrorResponseSchema)로 바꾼다.
 * Controller에 들어오기 전의 오류(잘못된 JSON, body 한도 초과)도 여기로 온다.
 * 요청 본문·스택·내부 오류 메시지는 응답과 로그에 넣지 않는다.
 */
@Catch()
export class RecapExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, body } = toErrorResponse(exception);
    if (status >= 500 && !(exception instanceof RecapFailure)) {
      // 예상하지 못한 오류: 이름만 남긴다(메시지에 입력 내용이 섞여 있을 수 있음).
      this.logger.error(`Unhandled ${exception instanceof Error ? exception.name : 'error'}`);
    }
    if (response.headersSent || response.writableEnded) return;
    response.status(status).json(body);
  }
}

export function toErrorResponse(exception: unknown): { status: number; body: RecapErrorResponse } {
  if (exception instanceof RecapFailure) {
    return {
      status: RECAP_FAILURE_STATUS[exception.code] ?? HttpStatus.INTERNAL_SERVER_ERROR,
      body: { code: exception.code, message: exception.message },
    };
  }

  const status = httpStatusOf(exception);
  const code: RecapErrorCode =
    status === HttpStatus.PAYLOAD_TOO_LARGE
      ? 'INPUT_TOO_LARGE'
      : status >= 400 && status < 500
        ? 'INVALID_REQUEST'
        : 'INTERNAL_ERROR';
  const message =
    code === 'INPUT_TOO_LARGE'
      ? 'Request body is too large'
      : code === 'INVALID_REQUEST'
        ? `Invalid request (${status})`
        : 'Internal server error';
  return { status: code === 'INTERNAL_ERROR' ? 500 : status, body: { code, message } };
}

/** Nest HttpException 또는 body-parser 오류(`status`·`type` 속성)의 HTTP 상태 */
function httpStatusOf(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  if (typeof exception === 'object' && exception !== null && 'status' in exception) {
    const status = (exception as { status: unknown }).status;
    if (typeof status === 'number' && status >= 400 && status < 600) return status;
  }
  return HttpStatus.INTERNAL_SERVER_ERROR;
}
