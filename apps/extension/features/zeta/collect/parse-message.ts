import type { MessageBlock, MessageRole, Paragraph, ParagraphKind } from '@previously-on/shared';
import { type MessageTime, messageTimeFromKey, parseMessageKey } from './message-id';

/**
 * 제타 채팅 iframe의 메시지 행 하나를 구조로 바꾼다 (2026-12-05 사용자 콘솔 확인 구조, 기술 문서 §2).
 *
 * - 본문: 행 안의 `.chat` 하나가 말풍선 하나(블록 하나)다.
 * - 캐릭터: `.chat > p` 여러 개. `em`만 있는 `p`는 지문(ACTION), 일반 `p`는 대사(DIALOGUE), 섞이면 MIXED.
 * - 사용자: `.ml-auto` 줄 안의 `.chat`에 `p` 없이 텍스트가 바로 있다. 지문·대사 구분 근거가 없어 UNKNOWN.
 * - 내레이션: 이름표(`span.caption1`)도 아바타(`img.rounded-full`)도 없는 말풍선(플롯 도입부 등에서 확인).
 *   일반 문단은 대사가 아니므로 종류를 UNKNOWN으로 둔다. 아바타는 있는데 이름표가 없으면 역할도 UNKNOWN.
 * - 화자: 말풍선에서 위로 올라가며 처음 만나는 `span.caption1`. 리롤 메시지 아래 버튼 줄에도
 *   `caption1`이 있어서 행 전체에서 찾지 않는다.
 * - 리롤: 행 안에 `.swiper`가 있으면 `.swiper-slide-active`만 읽는다(다음 슬라이드에는 로딩 표시만 있음).
 * - 그림 메시지: 말풍선(`.chat`) 없이 이미지만 있고 글자가 없는 행(플롯 도입부 그림, 2026-12-05 콘솔 확인:
 *   `button > img.rounded-12`). 이야기 글이 아니므로 `imageOnly`로 표시하고 대화에서 뺀다(DECISIONS D-32).
 *   글자·말풍선·아바타가 하나라도 있으면 그림 메시지로 보지 않는다.
 *
 * 확실히 읽지 못한 부분이 있으면 `hasUnparsedContent`로 표시하고, 추측으로 채우지 않는다.
 */

export type ParsedMessageRow = {
  messageId: string;
  /** 행의 `data-index`(클수록 최신). 화면 관찰 순서이며 대화 순서의 근거로만 쓴다 */
  observedIndex: number;
  time: MessageTime;
  blocks: MessageBlock[];
  hasUnparsedContent: boolean;
  /** 글자 없이 이미지만 있는 행. 이야기 글이 아니라 판정·서버 입력에서 뺀다 */
  imageOnly?: boolean;
};

/** 수집기가 검증한 대화 순서(0부터)를 붙인 메시지. 메모리에만 둔다 */
export type CollectedMessage = ParsedMessageRow & { order: number };

const CHAT_SELECTOR = '.chat';
const SPEAKER_SELECTOR = 'span.caption1';
const USER_LINE_SELECTOR = '.ml-auto';
const AVATAR_SELECTOR = 'img.rounded-full';
const SWIPER_SELECTOR = '.swiper';
const ACTIVE_SLIDE_SELECTOR = '.swiper-slide-active';
/** 글자 없이 꾸밈만 하는 요소. 본문으로 보지 않는다 */
const IGNORABLE_TAGS = new Set(['BR', 'svg', 'SVG']);

/** 메시지 행이 아니면(키 형식이 다르거나 data-index가 없으면) null */
export function parseMessageRow(
  row: HTMLElement,
  now: number = Date.now(),
): ParsedMessageRow | null {
  const key = row.dataset.key ?? '';
  const index = row.dataset.index ?? '';
  // Number('')는 0이라 형식부터 확인한다
  if (!parseMessageKey(key) || !/^\d+$/.test(index)) return null;
  const observedIndex = Number(index);

  const content = readRowContent(row);
  return {
    messageId: key,
    observedIndex,
    time: messageTimeFromKey(key, now),
    ...content,
  };
}

function readRowContent(
  row: HTMLElement,
): Pick<ParsedMessageRow, 'blocks' | 'hasUnparsedContent' | 'imageOnly'> {
  const root = contentRoot(row);
  if (!root) return { blocks: [], hasUnparsedContent: true };

  const chats = [...root.querySelectorAll<HTMLElement>(CHAT_SELECTOR)];
  if (chats.length === 0) {
    return isImageOnly(root)
      ? { blocks: [], hasUnparsedContent: false, imageOnly: true }
      : { blocks: [], hasUnparsedContent: true };
  }

  let hasUnparsedContent = false;
  const blocks: MessageBlock[] = [];
  for (const chat of chats) {
    const speaker = readSpeaker(chat, root);
    const role = readRole(chat, root, speaker);
    const parsed = readParagraphs(chat, role === 'CHARACTER' ? 'DIALOGUE' : 'UNKNOWN');
    hasUnparsedContent ||= parsed.hasUnparsedContent;
    if (parsed.paragraphs.length === 0) {
      hasUnparsedContent = true;
      continue;
    }
    blocks.push({ role, speaker, paragraphs: parsed.paragraphs });
  }
  return { blocks, hasUnparsedContent };
}

/** 말풍선이 없는 행 중 그림 메시지인지: 이미지가 있고, 아바타와 글자가 없다 */
function isImageOnly(root: HTMLElement): boolean {
  if (!root.querySelector('img') || root.querySelector(AVATAR_SELECTOR)) return false;
  return normalizeInline(root.textContent ?? '') === '';
}

function readRole(chat: HTMLElement, root: HTMLElement, speaker: string | null): MessageRole {
  if (closestWithin(chat, USER_LINE_SELECTOR, root)) return 'USER';
  if (speaker !== null) return 'CHARACTER';
  // 말풍선 하나짜리 행(콘솔 확인)이라 행 안에 아바타가 없으면 이 말풍선에도 없다
  return root.querySelector(AVATAR_SELECTOR) ? 'UNKNOWN' : 'NARRATION';
}

/** 리롤 메시지면 현재 보이는 슬라이드, 아니면 행 전체. 리롤인데 현재 슬라이드가 없으면 null */
function contentRoot(row: HTMLElement): HTMLElement | null {
  if (!row.querySelector(SWIPER_SELECTOR)) return row;
  const active = row.querySelectorAll<HTMLElement>(ACTIVE_SLIDE_SELECTOR);
  return active.length === 1 ? (active[0] ?? null) : null;
}

function closestWithin(el: Element, selector: string, root: Element): Element | null {
  const found = el.closest(selector);
  return found && root.contains(found) ? found : null;
}

function readSpeaker(chat: HTMLElement, root: HTMLElement): string | null {
  let node: HTMLElement | null = chat.parentElement;
  while (node && root.contains(node)) {
    const label = node.querySelector(SPEAKER_SELECTOR);
    if (label) return normalizeInline(label.textContent ?? '') || null;
    if (node === root) break;
    node = node.parentElement;
  }
  return null;
}

/**
 * `.chat`의 자식을 순서대로 문단으로 바꾼다.
 * 요소는 문단 하나, 바로 들어 있는 텍스트는 줄마다 문단 하나(`whitespace-pre-wrap`이라 줄바꿈이 의미 있음).
 */
function readParagraphs(
  chat: HTMLElement,
  plainKind: ParagraphKind,
): { paragraphs: Paragraph[]; hasUnparsedContent: boolean } {
  const paragraphs: Paragraph[] = [];
  let hasUnparsedContent = false;

  for (const node of chat.childNodes) {
    if (node.nodeType === node.TEXT_NODE) {
      for (const line of (node.textContent ?? '').split('\n')) {
        const text = normalizeInline(line);
        if (text) paragraphs.push({ kind: plainKind, text });
      }
      continue;
    }
    if (node.nodeType !== node.ELEMENT_NODE) continue;
    const el = node as Element;
    if (IGNORABLE_TAGS.has(el.tagName)) continue;

    const text = normalizeBlock(el.textContent ?? '');
    if (!text) {
      // 글자 없는 요소(이미지 등)는 읽을 수 없는 본문으로 표시한다
      if (el.tagName !== 'P') hasUnparsedContent = true;
      continue;
    }
    paragraphs.push({ kind: paragraphKind(el, text, plainKind), text });
  }
  return { paragraphs, hasUnparsedContent };
}

function paragraphKind(el: Element, text: string, plainKind: ParagraphKind): ParagraphKind {
  if (el.tagName === 'EM') return 'ACTION';
  const emLength = [...el.querySelectorAll('em')]
    .map((em) => withoutSpaces(em.textContent ?? '').length)
    .reduce((sum, length) => sum + length, 0);
  if (emLength === 0) return plainKind;
  return emLength >= withoutSpaces(text).length ? 'ACTION' : 'MIXED';
}

function withoutSpaces(text: string): string {
  return text.replace(/\s+/g, '');
}

/** 한 줄 안의 연속 공백을 하나로 */
function normalizeInline(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** 문단 안의 줄바꿈은 살리고, 줄마다 공백을 정리한다 */
function normalizeBlock(text: string): string {
  return text.split('\n').map(normalizeInline).filter(Boolean).join('\n');
}
