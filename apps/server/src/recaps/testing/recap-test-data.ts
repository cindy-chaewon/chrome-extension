import type { GenerateRecapRequest, RecapContent } from '@previously-on/shared';

/** 테스트 전용 가상 데이터. 실제 제타 대화가 아니다. */

export const validRecapContent: RecapContent = {
  episodeTitle: '등대지기의 마지막 편지',
  overview: '하린은 등대에서 발견한 편지의 주인을 찾기로 한다.',
  narrative: [
    '폭풍이 지나간 아침, 하린은 등대 계단 아래에서 젖은 편지를 발견했다.',
    '편지를 함께 읽은 두 사람은 보낸 사람을 찾아 마을로 내려가기로 했다.',
  ],
  highlights: [
    {
      type: 'CLUES',
      title: '편지가 남긴 단서',
      items: [{ title: '젖은 봉투', description: '봉투에는 오래된 우체국 소인이 찍혀 있었다.' }],
    },
  ],
  unfinishedStories: [
    { title: '편지의 주인', description: '편지를 보낸 사람은 아직 찾지 못했다.' },
  ],
};

export const sampleRecapRequest: GenerateRecapRequest = {
  messages: [
    {
      blocks: [
        {
          role: 'NARRATION',
          speaker: null,
          paragraphs: [
            { kind: 'ACTION', text: '폭풍이 지나간 아침, 등대 계단 아래에 젖은 편지가 놓여 있다.' },
          ],
        },
      ],
    },
    {
      blocks: [
        {
          role: 'USER',
          speaker: '도윤',
          paragraphs: [{ kind: 'UNKNOWN', text: '이거 누가 보낸 거지?' }],
        },
      ],
    },
    {
      blocks: [
        {
          role: 'CHARACTER',
          speaker: '하린',
          paragraphs: [
            { kind: 'ACTION', text: '편지를 조심스럽게 펼친다.' },
            { kind: 'DIALOGUE', text: '마을 우체국에 가 보면 알 수 있을 거야.' },
          ],
        },
      ],
    },
  ],
};
