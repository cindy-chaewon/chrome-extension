import {
  type Highlight,
  HighlightSchema,
  type HighlightType,
  type RecapContent,
  RecapContentSchema,
} from '@previously-on/shared';

/**
 * 지난 이야기 콘텐츠 Mock (개발·테스트 전용).
 * Figma 예시의 가상 이야기 "폐급 스파이들"을 바탕으로 한다. 실제 사용자 대화는 쓰지 않는다.
 * 모든 값은 모듈 로드 시 Shared Schema로 검증한다.
 */

const relationships: Highlight = {
  type: 'RELATIONSHIPS',
  title: '우리 사이의 변화',
  items: [
    {
      title: '경계 → 임시 동맹',
      description: '파티장 위기를 계기로 서로를 이용하기 위한 동맹을 맺었다.',
    },
    {
      title: '다시 흔들리는 신뢰',
      description: '조직 문양을 발견한 뒤 상대의 진짜 목적을 의심하기 시작했다.',
    },
  ],
};

const journey: Highlight = {
  type: 'JOURNEY',
  title: '지금까지의 여정',
  items: [
    { title: '파티장 잠입', description: '목표 인물의 금고 위치를 확인했다.' },
    { title: '첫 번째 탈출', description: '경비를 따돌리고 안전가옥으로 돌아왔다.' },
  ],
};

const conflicts: Highlight = {
  type: 'CONFLICTS',
  title: '엇갈리는 마음과 갈등',
  items: [
    {
      title: '숨겨 둔 가방',
      description: '가방을 확인하려는 쪽과 감추려는 쪽이 끝내 언성을 높였다.',
    },
  ],
};

const clues: Highlight = {
  type: 'CLUES',
  title: '드러난 단서들',
  items: [
    { title: '낯익은 조직의 문양', description: '상대의 가방 안쪽에 새겨져 있었다.' },
    { title: '위조된 신분증', description: '두 사람의 신분증은 같은 위조범의 솜씨였다.' },
  ],
};

const world: Highlight = {
  type: 'WORLD',
  title: '우리가 마주한 세계',
  items: [
    { title: '파티장', description: '정보원들이 신분을 숨기고 거래하는 장소였다.' },
    { title: '안전가옥', description: '두 사람이 임시로 머무는 유일한 은신처다.' },
  ],
};

const moments: Highlight = {
  type: 'MOMENTS',
  title: '이야기의 전환점',
  items: [
    {
      title: '손을 잡은 순간',
      description: '경비에게 발각될 위기에서 둘은 처음으로 같은 편이 되었다.',
    },
  ],
};

/** 6개 Highlight 유형 샘플 (아이콘·섹션 레이아웃 확인용) */
export const highlightSamples: Record<HighlightType, Highlight> = Object.fromEntries(
  [relationships, conflicts, clues, world, journey, moments].map((h) => [
    h.type,
    HighlightSchema.parse(h),
  ]),
) as Record<HighlightType, Highlight>;

const base = {
  episodeTitle: '거짓말로 시작된 동맹',
  overview:
    '서로를 경계하던 두 스파이는 예상치 못한 위기를 계기로 함께 움직이기 시작했다. 하지만 서로에게 숨긴 비밀은 아직 그대로다.',
  narrative: [
    '모든 것은 위조된 신분증 한 장에서 시작되었다. 같은 목표를 쫓던 두 스파이는 서로의 정체를 모른 채 같은 파티장에 잠입했다.',
    '경비에게 발각될 위기에 처하자 둘은 어쩔 수 없이 손을 잡았다. 임시 동맹은 생각보다 손발이 잘 맞았고, 첫 번째 탈출은 무사히 끝났다.',
    '그러나 안전가옥으로 돌아온 뒤, 상대의 가방에서 낯익은 조직의 문양이 발견되면서 둘 사이에는 다시 미묘한 긴장이 흐르기 시작했다.',
  ],
} satisfies Pick<RecapContent, 'episodeTitle' | 'overview' | 'narrative'>;

const unfinishedStories: RecapContent['unfinishedStories'] = [
  { title: '금고 속 서류의 정체', description: '아직 열어 보지 못했다.' },
  { title: '상대가 속한 조직', description: '문양의 의미는 밝혀지지 않았다.' },
];

/** Figma S-06 기준: 맞춤형 2개 + 아직 끝나지 않은 이야기 */
export const fullContent = RecapContentSchema.parse({
  ...base,
  highlights: [relationships, journey],
  unfinishedStories,
});

/** 선택 섹션 없음 (맞춤형·미해결 섹션 숨김) */
export const noOptionalContent = RecapContentSchema.parse({
  ...base,
  highlights: [],
  unfinishedStories: [],
});

/** 맞춤형 콘텐츠만 */
export const highlightsOnlyContent = RecapContentSchema.parse({
  ...base,
  highlights: [conflicts, clues],
  unfinishedStories: [],
});

/** 아직 끝나지 않은 이야기만 */
export const unfinishedOnlyContent = RecapContentSchema.parse({
  ...base,
  highlights: [],
  unfinishedStories,
});

/** 나머지 유형(WORLD, MOMENTS) 확인용 */
export const worldMomentsContent = RecapContentSchema.parse({
  ...base,
  highlights: [world, moments],
  unfinishedStories: [unfinishedStories[0]],
});

const longSentence =
  '안전가옥의 창문 너머로 새벽빛이 스며들 때까지 두 사람은 한마디도 하지 않은 채 서로의 숨소리만 살폈고, 탁자 위에 놓인 가방과 위조된 신분증, 그리고 아직 열어 보지 못한 금고 속 서류가 앞으로 어떤 선택을 강요할지 저마다 계산하고 있었다.';

/** 긴 제목·긴 본문·최대 개수 (줄바꿈·스크롤·하단 고정 영역 확인용) */
export const longTextContent = RecapContentSchema.parse({
  episodeTitle:
    '거짓말로 시작된 동맹, 그리고 서로의 가방 속에 숨겨 둔 비밀이 밝혀지기 직전의 아주 긴 밤에 대하여',
  overview: `${longSentence} ${longSentence}`,
  narrative: Array.from({ length: 5 }, () => `${longSentence} ${longSentence}`),
  highlights: [
    {
      ...relationships,
      items: [
        ...relationships.items,
        {
          title: `아주 긴 항목 제목 ${'— 끝나지 않는 의심 '.repeat(3)}`,
          description: longSentence,
        },
      ],
    },
    { ...clues, items: [...clues.items, { title: '세 번째 단서', description: longSentence }] },
  ],
  unfinishedStories: [
    ...unfinishedStories,
    { title: '새벽에 걸려 온 전화', description: longSentence },
  ],
});
