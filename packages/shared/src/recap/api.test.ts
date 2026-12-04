import { describe, expect, it } from 'vitest';
import {
  GenerateRecapRequestSchema,
  GenerateRecapResponseSchema,
  RECAP_ERROR_CODES,
  RecapErrorResponseSchema,
} from './api.js';

const message = {
  blocks: [
    {
      role: 'NARRATION',
      speaker: null,
      paragraphs: [{ kind: 'ACTION', text: '파티장의 조명이 꺼졌다.' }],
    },
    {
      role: 'CHARACTER',
      speaker: '레오',
      paragraphs: [{ kind: 'DIALOGUE', text: '"지금이야, 따라와."' }],
    },
  ],
};

const content = {
  episodeTitle: '거짓말로 시작된 동맹',
  overview: '두 스파이는 함께 움직이기 시작했다.',
  narrative: ['첫 문단.', '둘째 문단.'],
  highlights: [],
  unfinishedStories: [],
};

describe('GenerateRecapRequestSchema', () => {
  it('대화 메시지 배열을 통과한다', () => {
    expect(GenerateRecapRequestSchema.safeParse({ messages: [message] }).success).toBe(true);
  });

  it('빈 메시지 배열을 거부한다', () => {
    expect(GenerateRecapRequestSchema.safeParse({ messages: [] }).success).toBe(false);
  });

  it('블록이나 문단이 비어 있는 메시지를 거부한다', () => {
    expect(GenerateRecapRequestSchema.safeParse({ messages: [{ blocks: [] }] }).success).toBe(
      false,
    );
    expect(
      GenerateRecapRequestSchema.safeParse({
        messages: [{ blocks: [{ role: 'USER', speaker: null, paragraphs: [] }] }],
      }).success,
    ).toBe(false);
    expect(
      GenerateRecapRequestSchema.safeParse({
        messages: [
          {
            blocks: [{ role: 'USER', speaker: null, paragraphs: [{ kind: 'ACTION', text: ' ' }] }],
          },
        ],
      }).success,
    ).toBe(false);
  });

  it.each([
    ['최상위 roomId', { messages: [message], roomId: 'room-1' }],
    ['최상위 range', { messages: [message], range: { type: 'ALL' } }],
    ['메시지 id·시각', { messages: [{ ...message, id: 'm1', createdAt: '2026-12-01T00:00:00Z' }] }],
    [
      '블록 html',
      {
        messages: [{ blocks: [{ ...message.blocks[0], html: '<p>파티장</p>' }] }],
      },
    ],
    [
      '문단 observedIndex',
      {
        messages: [
          {
            blocks: [
              {
                role: 'USER',
                speaker: null,
                paragraphs: [{ kind: 'ACTION', text: '문을 연다.', observedIndex: 3 }],
              },
            ],
          },
        ],
      },
    ],
  ])('정의 외 메타데이터(%s)를 거부한다', (_label, body) => {
    expect(GenerateRecapRequestSchema.safeParse(body).success).toBe(false);
  });

  it('정의되지 않은 role·kind를 거부한다', () => {
    expect(
      GenerateRecapRequestSchema.safeParse({
        messages: [
          {
            blocks: [{ role: 'SYSTEM', speaker: null, paragraphs: message.blocks[0]?.paragraphs }],
          },
        ],
      }).success,
    ).toBe(false);
  });
});

describe('GenerateRecapResponseSchema', () => {
  it('콘텐츠와 생성 시각을 통과한다', () => {
    expect(
      GenerateRecapResponseSchema.safeParse({ content, createdAt: '2026-12-04T03:00:00Z' }).success,
    ).toBe(true);
  });

  it('생성 시각이 없거나 ISO 형식이 아니면 거부한다', () => {
    expect(GenerateRecapResponseSchema.safeParse({ content }).success).toBe(false);
    expect(GenerateRecapResponseSchema.safeParse({ content, createdAt: '12월 4일' }).success).toBe(
      false,
    );
  });

  it('콘텐츠가 규칙을 어기면 거부한다', () => {
    expect(
      GenerateRecapResponseSchema.safeParse({
        content: { ...content, narrative: ['한 문단만'] },
        createdAt: '2026-12-04T03:00:00Z',
      }).success,
    ).toBe(false);
  });
});

describe('RecapErrorResponseSchema', () => {
  it.each(RECAP_ERROR_CODES)('%s 코드를 통과한다', (code) => {
    expect(RecapErrorResponseSchema.safeParse({ code, message: 'debug' }).success).toBe(true);
  });

  it('정의되지 않은 코드와 빈 message를 거부한다', () => {
    expect(RecapErrorResponseSchema.safeParse({ code: 'UNKNOWN', message: 'x' }).success).toBe(
      false,
    );
    expect(
      RecapErrorResponseSchema.safeParse({ code: 'INTERNAL_ERROR', message: '' }).success,
    ).toBe(false);
  });
});
