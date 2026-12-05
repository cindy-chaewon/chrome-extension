import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import { GenerateRecapRequestSchema, type GenerateRecapResponse } from '@previously-on/shared';
import type { Response } from 'express';
import { ClientAbortedError, RecapFailure } from './recap-failure.js';
import { RecapsService } from './recaps.service.js';

@Controller('api/recaps')
export class RecapsController {
  // RecapsService는 NestJS DI가 런타임에 주입한다 (값 import 필요: `import type` 금지).
  constructor(private readonly recapsService: RecapsService) {}

  /**
   * POST /api/recaps/generate. 요청은 Shared Schema로 검증한다(roomId·ID·시각 같은 추가 키는 거부).
   *
   * 클라이언트 취소: `req`의 close는 요청 body를 다 읽은 뒤에도 발생하므로 쓰지 않는다.
   * 응답 쪽 close에서 응답을 끝까지 보내지 못한 경우(`!writableFinished`)만 클라이언트가 끊은 것으로 본다.
   */
  @Post('generate')
  @HttpCode(200)
  async generate(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<GenerateRecapResponse> {
    const parsed = GenerateRecapRequestSchema.safeParse(body);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((issue) => issue.path.join('.') || '(root)');
      throw new RecapFailure(
        'INVALID_REQUEST',
        `Invalid request: ${[...new Set(paths)].join(', ')}`,
      );
    }

    const clientAbort = new AbortController();
    const onClose = () => {
      if (!res.writableFinished) clientAbort.abort(new ClientAbortedError());
    };
    res.on('close', onClose);
    try {
      return await this.recapsService.generate(parsed.data, clientAbort.signal);
    } finally {
      res.off('close', onClose);
    }
  }
}
