import { RECAP_GEMINI_RESPONSE_SCHEMA } from './gemini-response-schema.js';

function collectKeys(node: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(node)) {
    for (const item of node) collectKeys(item, keys);
  } else if (typeof node === 'object' && node !== null) {
    for (const [key, value] of Object.entries(node)) {
      keys.add(key);
      collectKeys(value, keys);
    }
  }
  return keys;
}

describe('RECAP_GEMINI_RESPONSE_SCHEMA', () => {
  const schema = RECAP_GEMINI_RESPONSE_SCHEMA as {
    type: string;
    required: string[];
    properties: Record<string, Record<string, unknown>>;
  };

  it('RecapContent의 키와 필수 항목, 개수 제한을 담는다', () => {
    expect(schema.type).toBe('object');
    expect(schema.required).toEqual([
      'episodeTitle',
      'overview',
      'narrative',
      'highlights',
      'unfinishedStories',
    ]);
    expect(schema.properties.narrative).toMatchObject({ minItems: 1, maxItems: 5 });
    expect(schema.properties.highlights).toMatchObject({ maxItems: 2 });
    expect(schema.properties.unfinishedStories).toMatchObject({ maxItems: 3 });
  });

  it('Gemini가 지원하지 않는 키워드(pattern, $schema 등)를 빼되 속성 이름은 지우지 않는다', () => {
    const keys = collectKeys(schema);
    expect(keys.has('pattern')).toBe(false);
    expect(keys.has('maxLength')).toBe(false);
    expect(keys.has('$schema')).toBe(false);
    // 속성 이름 "type"·"title"·"items"(highlight 항목)는 키워드와 이름이 같아도 남아 있어야 한다
    const highlight = (schema.properties.highlights as { items: { properties: object } }).items;
    expect(Object.keys(highlight.properties)).toEqual(['type', 'title', 'items']);
  });
});
