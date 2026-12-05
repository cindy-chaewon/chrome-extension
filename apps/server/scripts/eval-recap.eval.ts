import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  countRecapInputChars,
  type GenerateRecapRequest,
  GenerateRecapRequestSchema,
  MAX_RECAP_INPUT_CHARS,
  type RecapContent,
  RecapContentSchema,
} from '@previously-on/shared';
import { loadServerEnv } from '../src/config/env.js';
import { createGeminiApi, GEMINI_GENERATION_SETTINGS } from '../src/recaps/gemini-api.js';
import { RECAP_GEMINI_RESPONSE_SCHEMA } from '../src/recaps/gemini-response-schema.js';
import { buildRecapUserContent, RECAP_SYSTEM_INSTRUCTION } from '../src/recaps/recap-prompt.js';
import {
  longFixtures,
  QUALITY_FIXTURES,
  type RecapFixture,
} from '../test/fixtures/recap/fixtures.js';

/**
 * 실제 Gemini 프롬프트 평가 (Phase 04-4). 사람이 직접 실행할 때만 돈다: `pnpm --filter @previously-on/server eval:recap`
 * - `pnpm test`·CI에는 포함되지 않는다(vitest.eval.config.ts만 이 파일을 읽는다). 비용·무료 한도를 쓴다.
 * - 서버와 같은 프롬프트·Schema·호출 설정을 쓴다. 자동 재시도 없음.
 * - 평가는 네 가지로 나눈다: ① JSON Schema 적합(STOP으로 끝난 JSON) ② Zod 통과 ③ 사실성 ④ 서사 품질.
 *   ③·④는 사람이 아래 출력의 정답 메모(review)와 대조한다.
 * - 가상 fixture는 결과 본문을 출력한다. eval-local/(본인 테스트 방, Git 제외) 입력은 수치만 출력한다.
 * - API 키는 읽어서 SDK에 넘길 뿐 출력하지 않는다.
 */

const EVAL_LOCAL_DIR = fileURLToPath(new URL('../eval-local/', import.meta.url));
/** 무료 등급 분당 요청 한도를 넘지 않도록 호출 사이에 쉰다 */
const PAUSE_MS = 7_000;

interface EvalRow {
  id: string;
  chars: number;
  ms: number;
  finishReason: string;
  jsonOk: boolean;
  zodOk: string;
  tokens: string;
  charsPerToken: string;
  shape: string;
  maxLengths: string;
}

function maxLengths(content: RecapContent): string {
  const longest = (values: string[]) => Math.max(0, ...values.map((value) => value.length));
  const items = [...content.highlights.flatMap((h) => h.items), ...content.unfinishedStories];
  return [
    `title ${content.episodeTitle.length}`,
    `overview ${content.overview.length}`,
    `narrative ${longest(content.narrative)}`,
    `hl.title ${longest(content.highlights.map((h) => h.title))}`,
    `item.title ${longest(items.map((i) => i.title))}`,
    `item.desc ${longest(items.map((i) => i.description))}`,
  ].join(' · ');
}

function printContent(content: RecapContent): void {
  console.log(`  [제목] ${content.episodeTitle}`);
  console.log(`  [한눈에] ${content.overview}`);
  for (const [index, paragraph] of content.narrative.entries()) {
    console.log(`  [줄거리 ${index + 1}] ${paragraph}`);
  }
  for (const highlight of content.highlights) {
    console.log(`  [${highlight.type}] ${highlight.title}`);
    for (const item of highlight.items) console.log(`    - ${item.title}: ${item.description}`);
  }
  for (const item of content.unfinishedStories)
    console.log(`  [미해결] ${item.title}: ${item.description}`);
}

function printReview(review: RecapFixture['review']): void {
  console.log(`  ▷ 정답 메모 — 사실: ${review.facts.join(' / ') || '-'}`);
  console.log(`  ▷ 남은 일: ${review.unresolved.join(' / ') || '(없음)'}`);
  console.log(`  ▷ 함정: ${review.traps.join(' / ')}`);
}

function loadLocalInputs(): { id: string; request: GenerateRecapRequest }[] {
  if (!existsSync(EVAL_LOCAL_DIR)) return [];
  return readdirSync(EVAL_LOCAL_DIR)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const parsed = GenerateRecapRequestSchema.safeParse(
        JSON.parse(readFileSync(`${EVAL_LOCAL_DIR}${name}`, 'utf8')),
      );
      if (!parsed.success) throw new Error(`eval-local/${name} is not a GenerateRecapRequest`);
      return { id: `local:${name}`, request: parsed.data };
    });
}

describe('recap prompt eval (실제 Gemini 호출)', () => {
  const env = loadServerEnv();

  it.skipIf(!env.GEMINI_API_KEY)(
    'fixture별 생성 결과와 수치',
    { timeout: 30 * 60_000 },
    async () => {
      const generate = createGeminiApi({ apiKey: env.GEMINI_API_KEY });
      const cases: {
        id: string;
        label: string;
        request: GenerateRecapRequest;
        review?: RecapFixture['review'];
        showContent: boolean;
      }[] = [
        ...QUALITY_FIXTURES.map((fixture) => ({ ...fixture, showContent: true })),
        ...(process.env.EVAL_LONG === '1'
          ? longFixtures(MAX_RECAP_INPUT_CHARS).map((fixture) => ({
              ...fixture,
              showContent: false,
            }))
          : []),
        ...loadLocalInputs().map((input) => ({
          ...input,
          label: '본인 테스트 방 (수치만)',
          showContent: false,
        })),
      ];
      const only = process.env.EVAL_ONLY?.split(',');
      const selected = only ? cases.filter((c) => only.includes(c.id)) : cases;

      console.log(
        `model=${env.GEMINI_MODEL} thinking=${GEMINI_GENERATION_SETTINGS.thinkingLevel} maxOutputTokens=${GEMINI_GENERATION_SETTINGS.maxOutputTokens} cases=${selected.length}`,
      );
      const rows: EvalRow[] = [];

      for (const [index, testCase] of selected.entries()) {
        if (index > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
        const chars = countRecapInputChars(testCase.request);
        console.log(
          `\n■ ${testCase.id} — ${testCase.label} (messages=${testCase.request.messages.length}, chars=${chars})`,
        );
        const startedAt = Date.now();
        const row: EvalRow = {
          id: testCase.id,
          chars,
          ms: 0,
          finishReason: '-',
          jsonOk: false,
          zodOk: '-',
          tokens: '-',
          charsPerToken: '-',
          shape: '-',
          maxLengths: '-',
        };
        try {
          const result = await generate({
            model: env.GEMINI_MODEL,
            systemInstruction: RECAP_SYSTEM_INSTRUCTION,
            userContent: buildRecapUserContent(testCase.request),
            responseJsonSchema: RECAP_GEMINI_RESPONSE_SCHEMA,
            signal: AbortSignal.timeout(env.GEMINI_TIMEOUT_MS),
          });
          row.ms = Date.now() - startedAt;
          row.finishReason = result.finishReason ?? 'none';
          const { promptTokens, outputTokens, thoughtsTokens } = result.usage;
          row.tokens = `in ${promptTokens ?? '?'} / out ${outputTokens ?? '?'} / thoughts ${thoughtsTokens ?? 0}`;
          // 입력 토큰에는 시스템 지시(약 900토큰)가 들어 있어 짧은 입력에서는 비율이 왜곡된다. 긴 입력에서만 계산한다.
          if (promptTokens && chars >= 10_000)
            row.charsPerToken = (chars / promptTokens).toFixed(2);

          let json: unknown;
          try {
            json = result.text ? JSON.parse(result.text) : undefined;
            row.jsonOk = json !== undefined && result.finishReason === 'STOP';
          } catch {
            row.jsonOk = false;
          }
          const parsed = RecapContentSchema.safeParse(json);
          row.zodOk = parsed.success
            ? 'PASS'
            : `FAIL(${parsed.error.issues.map((i) => i.path.join('.') || 'root').join(',')})`;
          if (parsed.success) {
            const content = parsed.data;
            row.shape = `narr ${content.narrative.length} · hl [${content.highlights.map((h) => h.type).join(',')}] · unfinished ${content.unfinishedStories.length}`;
            row.maxLengths = maxLengths(content);
            if (testCase.showContent) printContent(content);
          }
          if (testCase.review) printReview(testCase.review);
        } catch (error) {
          row.ms = Date.now() - startedAt;
          const status = (error as { status?: number }).status;
          row.finishReason = `ERROR${status ? ` ${status}` : ''} ${(error as Error).name}`;
        }
        console.log(
          `  → ${row.ms}ms · finish ${row.finishReason} · JSON ${row.jsonOk ? 'OK' : 'NG'} · Zod ${row.zodOk} · ${row.tokens} · chars/token ${row.charsPerToken}`,
        );
        console.log(`  → ${row.shape} · 최대 길이: ${row.maxLengths}`);
        rows.push(row);
      }

      console.log('\n=== 요약 (사실성·서사 품질은 위 출력과 정답 메모로 사람이 판정) ===');
      console.table(
        rows.map((row) => ({
          id: row.id,
          chars: row.chars,
          ms: row.ms,
          finish: row.finishReason,
          json: row.jsonOk ? 'OK' : 'NG',
          zod: row.zodOk,
          tokens: row.tokens,
          'chars/token': row.charsPerToken,
        })),
      );
    },
  );
});
