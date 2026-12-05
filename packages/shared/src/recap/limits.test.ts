import { describe, expect, it } from 'vitest';
import type { GenerateRecapRequest } from './api.js';
import { countRecapInputChars } from './limits.js';

describe('countRecapInputChars', () => {
  it('문단 본문과 화자 이름 길이만 더한다', () => {
    const request: GenerateRecapRequest = {
      messages: [
        {
          blocks: [
            {
              role: 'CHARACTER',
              speaker: '하린',
              paragraphs: [
                { kind: 'ACTION', text: '문을 연다.' },
                { kind: 'DIALOGUE', text: '왔어?' },
              ],
            },
          ],
        },
        {
          blocks: [{ role: 'USER', speaker: null, paragraphs: [{ kind: 'UNKNOWN', text: '응' }] }],
        },
      ],
    };
    expect(countRecapInputChars(request)).toBe(2 + 6 + 3 + 1);
  });
});
