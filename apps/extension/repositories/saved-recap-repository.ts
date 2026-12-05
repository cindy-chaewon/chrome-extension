import {
  type GeneratedRecap,
  GeneratedRecapSchema,
  type SavedRecap,
  SavedRecapSchema,
} from '@previously-on/shared';

/**
 * 저장한 이야기 저장소 (chrome.storage.local, DECISIONS D-11 · D-29).
 * - 채팅방마다 키 하나: `savedRecaps:v1:<roomId>` → SavedRecap[]. 다른 채팅방의 기록은 읽지 않는다.
 * - 사용자가 저장을 누른 생성 결과(불변 스냅샷)만 저장한다. 원본 대화는 저장하지 않는다.
 * - Room ID는 채팅방 구분용이며 인증 수단이 아니다(D-22).
 */

export const SAVED_RECAPS_KEY_PREFIX = 'savedRecaps:v1:';

export function savedRecapsKey(roomId: string): string {
  return `${SAVED_RECAPS_KEY_PREFIX}${roomId}`;
}

/** 키 → roomId. 이 저장소의 키가 아니면 null */
export function roomIdFromKey(key: string): string | null {
  return key.startsWith(SAVED_RECAPS_KEY_PREFIX)
    ? key.slice(SAVED_RECAPS_KEY_PREFIX.length) || null
    : null;
}

/** `browser.storage.local`에서 쓰는 부분만 (테스트에서 가짜로 바꾼다) */
export interface KeyValueArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

/** 저장·삭제 실패. STORAGE_FULL은 S-06 저장 불가 안내(S-06-D)로 이어진다 */
export class SavedRecapWriteError extends Error {
  constructor(readonly reason: 'STORAGE_FULL' | 'WRITE_FAILED') {
    super(`Saved recap write failed: ${reason}`);
    this.name = 'SavedRecapWriteError';
  }
}

/** Chrome은 용량 초과를 "QUOTA_BYTES quota exceeded" 같은 메시지의 Error로 거절한다 */
function isQuotaError(error: unknown): boolean {
  return error instanceof Error && /quota/i.test(error.message);
}

/** 저장 순서가 최근인 것이 먼저 (F-18). 같은 시각이면 생성이 최근인 것이 먼저 */
function byRecentlySaved(a: SavedRecap, b: SavedRecap): number {
  if (a.savedAt !== b.savedAt) return a.savedAt < b.savedAt ? 1 : -1;
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}

export interface SavedRecapRepository {
  /** 현재 채팅방의 저장한 이야기. 검증에 실패한 항목은 건너뛰고, 최근 저장 순으로 정렬한다 */
  listByRoom(roomId: string): Promise<SavedRecap[]>;
  /** 저장한다. 같은 id가 이미 있으면 다시 넣지 않고 기존 항목을 돌려준다(중복 저장 불가, F-41) */
  save(recap: GeneratedRecap): Promise<SavedRecap>;
  /** 삭제한다. 이미 없으면 그대로 성공 */
  remove(roomId: string, id: string): Promise<void>;
}

export function createSavedRecapRepository(
  area: KeyValueArea,
  now: () => Date = () => new Date(),
): SavedRecapRepository {
  /** 같은 채팅방 키의 읽기-수정-쓰기가 이 패널 안에서 겹치지 않게 한 줄로 세운다 */
  const queues = new Map<string, Promise<unknown>>();
  function serialize<T>(roomId: string, task: () => Promise<T>): Promise<T> {
    const previous = queues.get(roomId) ?? Promise.resolve();
    const next = previous.then(task, task);
    queues.set(
      roomId,
      next.catch(() => undefined),
    );
    return next;
  }

  /** 저장된 배열 그대로(raw)와 검증을 통과한 항목(valid). 다른 채팅방 항목이 섞여 있으면 보여 주지 않는다 */
  async function read(roomId: string): Promise<{ raw: unknown[]; valid: SavedRecap[] }> {
    const key = savedRecapsKey(roomId);
    const stored = (await area.get(key))[key];
    const raw = Array.isArray(stored) ? stored : [];
    const valid: SavedRecap[] = [];
    for (const item of raw) {
      const parsed = SavedRecapSchema.safeParse(item);
      if (parsed.success && parsed.data.roomId === roomId) valid.push(parsed.data);
    }
    return { raw, valid };
  }

  async function write(roomId: string, recaps: unknown[]): Promise<void> {
    const key = savedRecapsKey(roomId);
    try {
      if (recaps.length === 0) await area.remove(key);
      else await area.set({ [key]: recaps });
    } catch (error) {
      throw new SavedRecapWriteError(isQuotaError(error) ? 'STORAGE_FULL' : 'WRITE_FAILED');
    }
  }

  return {
    async listByRoom(roomId) {
      return (await read(roomId)).valid.sort(byRecentlySaved);
    },

    save(recap) {
      const generated = GeneratedRecapSchema.parse(recap);
      return serialize(generated.roomId, async () => {
        const { raw, valid } = await read(generated.roomId);
        const existing = valid.find((item) => item.id === generated.id);
        if (existing) return existing;
        // 기기 시계가 서버 생성 시각보다 이르면(시계 차이) 생성 시각을 저장 시각으로 쓴다.
        // 그대로 두면 SavedRecapSchema(저장 시각 ≥ 생성 시각)에 걸려 저장이 실패한다
        const nowDate = now();
        const savedAt =
          nowDate.getTime() < Date.parse(generated.createdAt)
            ? generated.createdAt
            : nowDate.toISOString();
        const saved = SavedRecapSchema.parse({ ...generated, savedAt });
        // 읽지 못한 항목(다른 버전·손상)은 지우지 않고 그대로 둔다. 목록에는 보이지 않는다
        await write(generated.roomId, [saved, ...raw]);
        return saved;
      });
    },

    remove(roomId, id) {
      return serialize(roomId, async () => {
        const { raw, valid } = await read(roomId);
        if (!valid.some((item) => item.id === id)) return;
        await write(
          roomId,
          raw.filter((item) => SavedRecapSchema.safeParse(item).data?.id !== id),
        );
      });
    },
  };
}
