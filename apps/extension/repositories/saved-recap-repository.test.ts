import type { GeneratedRecap } from '@previously-on/shared';
import { describe, expect, it } from 'vitest';
import { generatedRecap, generatedRecapMinimal, MOCK_ROOM_ID } from '@/mocks/recaps';
import {
  createSavedRecapRepository,
  type KeyValueArea,
  roomIdFromKey,
  SavedRecapWriteError,
  savedRecapsKey,
} from './saved-recap-repository';

function fakeArea(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = structuredClone(initial);
  let failWith: Error | null = null;
  const area: KeyValueArea = {
    async get(key) {
      return key in data ? { [key]: structuredClone(data[key]) } : {};
    },
    async set(items) {
      if (failWith) throw failWith;
      Object.assign(data, structuredClone(items));
    },
    async remove(key) {
      if (failWith) throw failWith;
      delete data[key];
    },
  };
  return {
    area,
    data,
    failNextWrites(error: Error | null) {
      failWith = error;
    },
  };
}

function clock(...isoTimes: string[]) {
  let index = 0;
  return () => new Date(isoTimes[Math.min(index++, isoTimes.length - 1)] as string);
}

const OTHER_ROOM = 'other-room';
const otherRoomRecap: GeneratedRecap = {
  ...generatedRecapMinimal,
  id: '7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
  roomId: OTHER_ROOM,
};

describe('saved recap repository', () => {
  it('저장한 이야기를 최근 저장 순으로 돌려준다', async () => {
    const { area } = fakeArea();
    const repo = createSavedRecapRepository(
      area,
      clock('2026-12-05T01:00:00Z', '2026-12-05T02:00:00Z'),
    );
    await repo.save(generatedRecap);
    await repo.save(generatedRecapMinimal);

    const list = await repo.listByRoom(MOCK_ROOM_ID);
    expect(list.map((recap) => recap.id)).toEqual([generatedRecapMinimal.id, generatedRecap.id]);
    expect(list[0]?.savedAt).toBe('2026-12-05T02:00:00.000Z');
  });

  it('같은 id는 한 번만 저장한다 (F-41)', async () => {
    const { area, data } = fakeArea();
    const repo = createSavedRecapRepository(
      area,
      clock('2026-12-05T01:00:00Z', '2026-12-05T02:00:00Z'),
    );
    const first = await repo.save(generatedRecap);
    const second = await repo.save(generatedRecap);

    expect(second).toEqual(first);
    expect(data[savedRecapsKey(MOCK_ROOM_ID)]).toHaveLength(1);
  });

  it('동시에 저장해도 서로 덮어쓰지 않는다', async () => {
    const { area } = fakeArea();
    const repo = createSavedRecapRepository(area, clock('2026-12-05T01:00:00Z'));
    await Promise.all([repo.save(generatedRecap), repo.save(generatedRecapMinimal)]);

    expect(await repo.listByRoom(MOCK_ROOM_ID)).toHaveLength(2);
  });

  it('채팅방마다 따로 저장하고 읽는다', async () => {
    const { area, data } = fakeArea();
    const repo = createSavedRecapRepository(area, clock('2026-12-05T01:00:00Z'));
    await repo.save(generatedRecap);
    await repo.save(otherRoomRecap);

    expect((await repo.listByRoom(MOCK_ROOM_ID)).map((recap) => recap.id)).toEqual([
      generatedRecap.id,
    ]);
    expect((await repo.listByRoom(OTHER_ROOM)).map((recap) => recap.id)).toEqual([
      otherRoomRecap.id,
    ]);
    expect(Object.keys(data).sort()).toEqual(
      [savedRecapsKey(MOCK_ROOM_ID), savedRecapsKey(OTHER_ROOM)].sort(),
    );
  });

  it('저장 결과에 원본 대화나 생성 결과 밖의 필드를 넣지 않는다', async () => {
    const { area, data } = fakeArea();
    const repo = createSavedRecapRepository(area, clock('2026-12-05T01:00:00Z'));
    await repo.save({ ...generatedRecap, messages: [{ text: '원문' }] } as GeneratedRecap);

    const [stored] = data[savedRecapsKey(MOCK_ROOM_ID)] as Record<string, unknown>[];
    expect(Object.keys(stored ?? {}).sort()).toEqual(
      [
        'content',
        'coveredPeriod',
        'createdAt',
        'id',
        'plotTitle',
        'requestedRange',
        'roomId',
        'savedAt',
        'schemaVersion',
      ].sort(),
    );
  });

  it('기기 시계가 생성 시각보다 이르면 생성 시각을 저장 시각으로 쓴다', async () => {
    const { area } = fakeArea();
    const repo = createSavedRecapRepository(area, clock('2026-01-01T00:00:00Z'));
    const saved = await repo.save(generatedRecap);
    expect(saved.savedAt).toBe(generatedRecap.createdAt);
  });

  it('읽을 수 없는 항목은 목록에서 빼되 지우지 않는다', async () => {
    const broken = { id: 'not-a-recap' };
    const { area, data } = fakeArea({ [savedRecapsKey(MOCK_ROOM_ID)]: [broken] });
    const repo = createSavedRecapRepository(area, clock('2026-12-05T01:00:00Z'));

    expect(await repo.listByRoom(MOCK_ROOM_ID)).toEqual([]);
    await repo.save(generatedRecap);
    expect(await repo.listByRoom(MOCK_ROOM_ID)).toHaveLength(1);
    expect(data[savedRecapsKey(MOCK_ROOM_ID)]).toContainEqual(broken);
  });

  it('저장 값이 배열이 아니면 빈 목록이다', async () => {
    const { area } = fakeArea({ [savedRecapsKey(MOCK_ROOM_ID)]: 'oops' });
    const repo = createSavedRecapRepository(area);
    expect(await repo.listByRoom(MOCK_ROOM_ID)).toEqual([]);
  });

  it('삭제한다. 없는 항목 삭제는 그대로 성공한다', async () => {
    const { area, data } = fakeArea();
    const repo = createSavedRecapRepository(area, clock('2026-12-05T01:00:00Z'));
    await repo.save(generatedRecap);
    await repo.save(generatedRecapMinimal);

    await repo.remove(MOCK_ROOM_ID, generatedRecap.id);
    expect((await repo.listByRoom(MOCK_ROOM_ID)).map((recap) => recap.id)).toEqual([
      generatedRecapMinimal.id,
    ]);

    await repo.remove(MOCK_ROOM_ID, generatedRecap.id);
    await repo.remove(MOCK_ROOM_ID, generatedRecapMinimal.id);
    expect(data).toEqual({});
  });

  it('용량 초과로 쓰지 못하면 STORAGE_FULL, 그 밖의 실패는 WRITE_FAILED', async () => {
    const storage = fakeArea();
    const repo = createSavedRecapRepository(storage.area);

    storage.failNextWrites(new Error('QUOTA_BYTES quota exceeded'));
    await expect(repo.save(generatedRecap)).rejects.toEqual(
      new SavedRecapWriteError('STORAGE_FULL'),
    );

    storage.failNextWrites(new Error('IO error'));
    await expect(repo.save(generatedRecap)).rejects.toEqual(
      new SavedRecapWriteError('WRITE_FAILED'),
    );

    // 실패한 뒤에도 다음 쓰기는 동작한다
    storage.failNextWrites(null);
    await repo.save(generatedRecap);
    expect(await repo.listByRoom(MOCK_ROOM_ID)).toHaveLength(1);
  });

  it('저장 키에서 채팅방을 알아낸다', () => {
    expect(roomIdFromKey(savedRecapsKey('abc'))).toBe('abc');
    expect(roomIdFromKey('somethingElse')).toBeNull();
    expect(roomIdFromKey(savedRecapsKey(''))).toBeNull();
  });
});
