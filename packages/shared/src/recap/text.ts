import { z } from 'zod';

/**
 * 공백이 아닌 글자가 하나 이상 있는 문자열.
 * 값을 바꾸지 않고(trim 하지 않음) 검사만 한다 — 대화 원문과 생성 결과를 그대로 보존하기 위함.
 */
export const NonBlankStringSchema = z.string().regex(/\S/, '빈 문자열은 허용되지 않습니다.');
