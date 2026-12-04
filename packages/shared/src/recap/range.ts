import { z } from 'zod';

/**
 * 이야기 범위(RequestedRange)와 실제 포함된 기간(CoveredPeriod).
 * 날짜는 KST(Asia/Seoul) 기준 `YYYY-MM-DD` 문자열로 다룬다.
 */

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** `YYYY-MM-DD`가 실제로 존재하는 날짜인지 확인한다 (예: 2026-02-30, 2025-02-29는 false). */
export function isValidCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * 주어진 시각의 KST 날짜(`YYYY-MM-DD`).
 * 한국은 일광절약시간을 쓰지 않으므로 고정 오프셋(+09:00)으로 계산한다. 브라우저 시간대와 무관하다.
 */
export function toKstDate(instant: Date): string {
  return new Date(instant.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 검증 시점의 KST 오늘 날짜. Schema 선언 시점이 아니라 호출할 때마다 계산한다. */
export function getKstToday(): string {
  return toKstDate(new Date());
}

export const CalendarDateSchema = z
  .string()
  .regex(DATE_PATTERN, '날짜는 YYYY-MM-DD 형식이어야 합니다.')
  .refine(isValidCalendarDate, '존재하지 않는 날짜입니다.');

export const AllRangeSchema = z.strictObject({
  type: z.literal('ALL'),
});

export const CustomRangeSchema = z
  .strictObject({
    type: z.literal('CUSTOM'),
    startDate: CalendarDateSchema,
    endDate: CalendarDateSchema,
  })
  .superRefine((range, ctx) => {
    // 같은 날짜(하루)는 허용한다. YYYY-MM-DD는 문자열 비교가 날짜 순서와 같다.
    if (range.startDate > range.endDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: '종료일은 시작일과 같거나 이후여야 합니다.',
      });
    }
    const today = getKstToday();
    if (range.endDate > today) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: '오늘 이후의 날짜는 선택할 수 없습니다.',
      });
    }
  });

export const RequestedRangeSchema = z.discriminatedUnion('type', [
  AllRangeSchema,
  CustomRangeSchema,
]);

/**
 * 선택 범위에 실제로 포함된 첫·마지막 메시지 시각(ISO 8601 UTC)과 메시지 수.
 * 메시지 시각을 확인할 수 없으면 각각 null이다.
 */
export const CoveredPeriodSchema = z
  .object({
    startAt: z.iso.datetime().nullable(),
    endAt: z.iso.datetime().nullable(),
    messageCount: z.int().min(1),
  })
  .superRefine((period, ctx) => {
    if (period.startAt && period.endAt && period.startAt > period.endAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['endAt'],
        message: 'endAt은 startAt과 같거나 이후여야 합니다.',
      });
    }
  });

export type RequestedRange = z.infer<typeof RequestedRangeSchema>;
export type AllRange = z.infer<typeof AllRangeSchema>;
export type CustomRange = z.infer<typeof CustomRangeSchema>;
export type CoveredPeriod = z.infer<typeof CoveredPeriodSchema>;
