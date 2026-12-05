import type { GeminiGenerateResult } from './gemini-api.js';
import { interpretGeminiResult } from './recap-result.js';
import { validRecapContent } from './testing/recap-test-data.js';

function result(overrides: Partial<GeminiGenerateResult>): GeminiGenerateResult {
  return {
    text: JSON.stringify(validRecapContent),
    finishReason: 'STOP',
    blockReason: undefined,
    usage: {},
    ...overrides,
  };
}

describe('interpretGeminiResult', () => {
  it('STOP + 올바른 JSON + Schema 통과면 콘텐츠를 돌려준다', () => {
    expect(interpretGeminiResult(result({}))).toEqual(validRecapContent);
  });

  it('프롬프트 차단은 CONTENT_BLOCKED', () => {
    expect(() => interpretGeminiResult(result({ blockReason: 'PROHIBITED_CONTENT' }))).toThrow(
      expect.objectContaining({ code: 'CONTENT_BLOCKED' }),
    );
  });

  it.each(['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'])(
    '응답 차단(%s)은 CONTENT_BLOCKED',
    (finishReason) => {
      expect(() => interpretGeminiResult(result({ finishReason }))).toThrow(
        expect.objectContaining({ code: 'CONTENT_BLOCKED' }),
      );
    },
  );

  it('MAX_TOKENS는 내용이 올바른 JSON이어도 성공으로 처리하지 않는다', () => {
    expect(() => interpretGeminiResult(result({ finishReason: 'MAX_TOKENS' }))).toThrow(
      expect.objectContaining({ code: 'INVALID_AI_RESPONSE' }),
    );
  });

  it.each([
    ['종료 사유 없음', { finishReason: undefined }],
    ['빈 응답', { text: '' }],
    ['JSON 아님', { text: '지난 이야기입니다' }],
    ['잘린 JSON', { text: '{"episodeTitle":"제목"' }],
    [
      'Schema 불일치(narrative 빈 배열)',
      { text: JSON.stringify({ ...validRecapContent, narrative: [] }) },
    ],
    [
      'Schema 불일치(유형 중복)',
      {
        text: JSON.stringify({
          ...validRecapContent,
          highlights: [validRecapContent.highlights[0], validRecapContent.highlights[0]],
        }),
      },
    ],
    [
      'Schema 불일치(빈 문자열)',
      { text: JSON.stringify({ ...validRecapContent, overview: '  ' }) },
    ],
  ] as const)('%s는 INVALID_AI_RESPONSE', (_label, overrides) => {
    expect(() => interpretGeminiResult(result(overrides))).toThrow(
      expect.objectContaining({ code: 'INVALID_AI_RESPONSE' }),
    );
  });

  it('오류 메시지에 응답 값(본문)을 넣지 않는다', () => {
    const text = JSON.stringify({
      ...validRecapContent,
      narrative: Array(6).fill('비밀스러운 본문 문장'),
    });
    try {
      interpretGeminiResult(result({ text }));
    } catch (error) {
      expect(String((error as Error).message)).not.toContain('비밀스러운');
      return;
    }
    throw new Error('should have thrown');
  });
});
