import { z } from 'zod';
import { RecapContentSchema } from './content.js';
import { CoveredPeriodSchema, RequestedRangeSchema, toKstDate } from './range.js';
import { NonBlankStringSchema } from './text.js';

/**
 * 생성된 지난 이야기(S-06)와 저장한 이야기(S-07) 스냅샷.
 * chrome.storage.local에만 저장되지만, 저장·불러오기 검증과 schemaVersion 관리를 위해 shared에 둔다.
 * Room ID는 채팅방별 구분용이며 인증 수단이 아니다. 외부 AI로 보내지 않는다.
 */

export const RECAP_SCHEMA_VERSION = 1;

export const GeneratedRecapSchema = z
  .object({
    /** 생성 시 한 번만 발급하고 저장 시 같은 ID를 쓴다. */
    id: z.uuid(),
    roomId: NonBlankStringSchema,
    /** 플롯 제목을 가져오지 못하면 null ('현재 채팅방'으로 표시) */
    plotTitle: NonBlankStringSchema.nullable(),
    requestedRange: RequestedRangeSchema,
    coveredPeriod: CoveredPeriodSchema,
    createdAt: z.iso.datetime(),
    content: RecapContentSchema,
    schemaVersion: z.literal(RECAP_SCHEMA_VERSION),
  })
  .superRefine((recap, ctx) => {
    // 직접 날짜 선택이면 실제 포함된 메시지 시각(KST 날짜)이 선택 기간 안에 있어야 한다.
    if (recap.requestedRange.type !== 'CUSTOM') return;
    const { startDate, endDate } = recap.requestedRange;
    const { startAt, endAt } = recap.coveredPeriod;
    if (startAt && toKstDate(new Date(startAt)) < startDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['coveredPeriod', 'startAt'],
        message: '포함된 첫 메시지가 선택한 시작일보다 이릅니다.',
      });
    }
    if (endAt && toKstDate(new Date(endAt)) > endDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['coveredPeriod', 'endAt'],
        message: '포함된 마지막 메시지가 선택한 종료일보다 늦습니다.',
      });
    }
  });

/** 저장 시각은 생성 시각과 같거나 이후다. ISO 표기(밀리초 유무)가 달라도 시각 값으로 비교한다 */
export const SavedRecapSchema = GeneratedRecapSchema.and(
  z.object({ savedAt: z.iso.datetime() }),
).refine((recap) => Date.parse(recap.savedAt) >= Date.parse(recap.createdAt), {
  path: ['savedAt'],
  message: '저장 시각은 생성 시각과 같거나 이후여야 합니다.',
});

export type GeneratedRecap = z.infer<typeof GeneratedRecapSchema>;
export type SavedRecap = z.infer<typeof SavedRecapSchema>;
