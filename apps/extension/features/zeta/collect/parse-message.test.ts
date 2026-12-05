// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { parseMessageRow } from './parse-message';

/**
 * 2026-12-05 사용자 콘솔(C)로 확인한 행 구조를 흉내 낸 가상 HTML. 실제 대화 내용은 쓰지 않는다.
 * 클래스는 파서가 쓰는 것과 관찰된 주요 클래스만 남겼다.
 */
const NOW = Date.UTC(2026, 11, 5);
// 10^13 - 8203687553109 = 2026-12-03T15:40:46.891Z
const KEY = 'message-MESSAGE-8203687553109-x9m2';

const characterBubble = (speaker: string, chatHtml: string) => `
  <div class="relative flex flex-col">
    <div class="flex flex-row items-start gap-1.5 py-2 pl-2">
      <button class="shrink-0"><img class="rounded-full" alt="" /></button>
      <div class="flex min-w-0 flex-col gap-1">
        <div class="flex min-w-0 flex-row items-center gap-1">
          <span class="min-w-0 caption1 text-white/70">${speaker}</span>
        </div>
        <div class="relative min-w-0 self-start">
          <div class="flex w-fit flex-col px-3 py-2">
            <div class="whitespace-pre-wrap text-white chat">${chatHtml}</div>
          </div>
        </div>
      </div>
    </div>
  </div>`;

const userBubble = (speaker: string, text: string) => `
  <div class="relative flex flex-col">
    <div class="ml-auto flex flex-row items-start gap-1.5 py-2 pr-2">
      <div class="flex min-w-0 flex-col items-end gap-1">
        <span class="caption1 text-primary-200/70">${speaker}</span>
        <div class="relative flex min-w-0 flex-row self-end">
          <div class="flex w-fit flex-col px-3 py-2">
            <div class="chat whitespace-pre-wrap text-white">${text}</div>
          </div>
        </div>
      </div>
      <button class="shrink-0"><img class="rounded-full" alt="" /></button>
    </div>
  </div>`;

/** 리롤 메시지: swiper 슬라이드 + 아래 버튼 줄(버튼 줄에도 caption1이 있음) */
const rerollRow = (activeHtml: string, { active = true } = {}) => `
  <div class="relative">
    <div><div>
      <section class="relative flex flex-row">
        <div class="swiper swiper-initialized">
          <div class="swiper-wrapper">
            <div class="swiper-slide${active ? ' swiper-slide-active' : ''}">${activeHtml}</div>
            <div class="swiper-slide swiper-slide-next">
              <div class="flex h-[40px] grow items-center justify-center"><div class="relative"></div></div>
            </div>
          </div>
        </div>
      </section>
    </div></div>
  </div>
  <div class="flex flex-row items-center gap-1.5 px-2 py-1">
    <div class="group flex min-w-0 flex-1">
      <button><span><span class="caption1 font-medium">모델명</span><span class="caption2">1/2</span></span></button>
    </div>
  </div>`;

function row(innerHtml: string, { key = KEY, index = '31' } = {}): HTMLElement {
  document.body.innerHTML = `
    <div data-index="${index}" data-key="${key}">
      <div class="absolute top-0 left-0 flex w-full flex-col">${innerHtml}</div>
    </div>`;
  const el = document.querySelector<HTMLElement>('[data-index]');
  if (!el) throw new Error('fixture row missing');
  return el;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('parseMessageRow', () => {
  it('캐릭터 메시지: em만 있는 p는 지문, 일반 p는 대사', () => {
    const parsed = parseMessageRow(
      row(
        characterBubble(
          '캐릭터A',
          `<p><em class="pr-1">문을 열고 들어온다.</em></p>
           <p>오랜만이야.</p>
           <p><em class="pr-1">잠시 머뭇거린다.</em></p>`,
        ),
      ),
      NOW,
    );

    expect(parsed).toEqual({
      messageId: KEY,
      observedIndex: 31,
      time: {
        status: 'OK',
        epochMs: Date.UTC(2026, 11, 3, 15, 40, 46, 891),
        source: 'MESSAGE_ID_RULE',
      },
      hasUnparsedContent: false,
      blocks: [
        {
          role: 'CHARACTER',
          speaker: '캐릭터A',
          paragraphs: [
            { kind: 'ACTION', text: '문을 열고 들어온다.' },
            { kind: 'DIALOGUE', text: '오랜만이야.' },
            { kind: 'ACTION', text: '잠시 머뭇거린다.' },
          ],
        },
      ],
    });
  });

  it('한 문단에 지문과 대사가 섞이면 MIXED', () => {
    const parsed = parseMessageRow(
      row(characterBubble('캐릭터A', '<p><em>웃으며</em> 그래, 가자.</p>')),
      NOW,
    );
    expect(parsed?.blocks[0]?.paragraphs).toEqual([{ kind: 'MIXED', text: '웃으며 그래, 가자.' }]);
  });

  it('사용자 메시지: .ml-auto 줄, p 없이 텍스트가 바로 있음 → USER, 줄마다 문단, 종류는 UNKNOWN', () => {
    const parsed = parseMessageRow(row(userBubble('나', '안녕?\n  오늘은   어땠어?\n\n')), NOW);
    expect(parsed?.blocks).toEqual([
      {
        role: 'USER',
        speaker: '나',
        paragraphs: [
          { kind: 'UNKNOWN', text: '안녕?' },
          { kind: 'UNKNOWN', text: '오늘은 어땠어?' },
        ],
      },
    ]);
    expect(parsed?.hasUnparsedContent).toBe(false);
  });

  it('리롤: 현재 슬라이드만 읽고, 버튼 줄의 caption1을 화자로 쓰지 않는다', () => {
    const parsed = parseMessageRow(
      row(rerollRow(characterBubble('캐릭터B', '<p>다시 생성된 대사.</p>'))),
      NOW,
    );
    expect(parsed?.blocks).toEqual([
      {
        role: 'CHARACTER',
        speaker: '캐릭터B',
        paragraphs: [{ kind: 'DIALOGUE', text: '다시 생성된 대사.' }],
      },
    ]);
    expect(parsed?.hasUnparsedContent).toBe(false);
  });

  it('리롤인데 현재 슬라이드를 찾지 못하면 본문을 추측하지 않는다', () => {
    const parsed = parseMessageRow(
      row(rerollRow(characterBubble('캐릭터B', '<p>대사.</p>'), { active: false })),
      NOW,
    );
    expect(parsed?.blocks).toEqual([]);
    expect(parsed?.hasUnparsedContent).toBe(true);
  });

  it('본문(.chat)이 없거나(응답 생성 중 등) 글자 없는 요소만 있으면 hasUnparsedContent', () => {
    const loading = parseMessageRow(row('<div data-testid="message-loading"></div>'), NOW);
    expect(loading?.blocks).toEqual([]);
    expect(loading?.hasUnparsedContent).toBe(true);

    const imageOnly = parseMessageRow(row(characterBubble('캐릭터A', '<img alt="" />')), NOW);
    expect(imageOnly?.blocks).toEqual([]);
    expect(imageOnly?.hasUnparsedContent).toBe(true);
  });

  it('말풍선 없이 이미지만 있는 행(플롯 도입부 그림)은 imageOnly이고 읽지 못한 부분이 아니다', () => {
    // 2026-12-05 콘솔: index 1 = div > div.mx-auto > button > img.rounded-12, 글자 0
    const parsed = parseMessageRow(
      row(`
        <div class="relative flex flex-col">
          <div class="mx-auto py-2">
            <button class="block border-0 bg-transparent p-0"><img class="size-full rounded-12 object-contain" alt="" /></button>
          </div>
        </div>`),
      NOW,
    );
    expect(parsed?.blocks).toEqual([]);
    expect(parsed?.hasUnparsedContent).toBe(false);
    expect(parsed?.imageOnly).toBe(true);
  });

  it('말풍선이 없어도 글자나 아바타가 있으면 그림 메시지로 보지 않는다', () => {
    const withText = parseMessageRow(row('<div><img alt="" /><span>설명</span></div>'), NOW);
    expect(withText?.imageOnly).toBeUndefined();
    expect(withText?.hasUnparsedContent).toBe(true);

    const withAvatar = parseMessageRow(
      row('<div><img class="rounded-full" alt="" /><img alt="" /></div>'),
      NOW,
    );
    expect(withAvatar?.imageOnly).toBeUndefined();
    expect(withAvatar?.hasUnparsedContent).toBe(true);
  });

  it('글과 이미지가 함께 있으면 글은 읽고 hasUnparsedContent로 표시한다', () => {
    const parsed = parseMessageRow(
      row(characterBubble('캐릭터A', '<p>대사.</p><img alt="" />')),
      NOW,
    );
    expect(parsed?.blocks[0]?.paragraphs).toEqual([{ kind: 'DIALOGUE', text: '대사.' }]);
    expect(parsed?.hasUnparsedContent).toBe(true);
  });

  it('이름표도 아바타도 없는 말풍선은 내레이션: em은 ACTION, 일반 문단은 UNKNOWN', () => {
    // 플롯 도입부 내레이션(2026-12-05 콘솔: 말풍선 1, 이름표 0, 아바타 0)
    const parsed = parseMessageRow(
      row(`
        <div class="relative flex flex-col">
          <div class="flex flex-row gap-1.5 px-2 py-2">
            <svg></svg>
            <div class="whitespace-pre-wrap chat"><p><em>기내에 안내 방송이 울린다.</em></p><p>긴 비행이 시작되었다.</p></div>
          </div>
        </div>`),
      NOW,
    );
    expect(parsed?.blocks).toEqual([
      {
        role: 'NARRATION',
        speaker: null,
        paragraphs: [
          { kind: 'ACTION', text: '기내에 안내 방송이 울린다.' },
          { kind: 'UNKNOWN', text: '긴 비행이 시작되었다.' },
        ],
      },
    ]);
    expect(parsed?.hasUnparsedContent).toBe(false);
  });

  it('아바타는 있는데 이름표가 없으면 역할을 추측하지 않고 UNKNOWN', () => {
    const parsed = parseMessageRow(
      row(
        characterBubble('', '<p>설명.</p>').replace(
          /<span class="min-w-0 caption1[^>]*><\/span>/,
          '',
        ),
      ),
      NOW,
    );
    expect(parsed?.blocks).toEqual([
      { role: 'UNKNOWN', speaker: null, paragraphs: [{ kind: 'UNKNOWN', text: '설명.' }] },
    ]);
  });

  it('메시지 행이 아니면 null (first-guide, data-index 없음)', () => {
    expect(parseMessageRow(row('<div></div>', { key: 'first-guide', index: '0' }), NOW)).toBeNull();
    expect(parseMessageRow(row(characterBubble('A', '<p>x</p>'), { index: '' }), NOW)).toBeNull();
  });

  it('ID 규칙 시각이 범위를 벗어나면 본문은 읽고 시각만 UNAVAILABLE', () => {
    const parsed = parseMessageRow(
      row(characterBubble('A', '<p>대사.</p>'), { key: 'message-MESSAGE-9999999999999-abc' }),
      NOW,
    );
    expect(parsed?.time).toEqual({ status: 'UNAVAILABLE', reason: 'OUT_OF_RANGE' });
    expect(parsed?.blocks).toHaveLength(1);
  });
});
