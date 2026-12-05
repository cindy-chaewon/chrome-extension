import type { GeneratedRecap } from '@previously-on/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { type Browser, browser } from 'wxt/browser';
import type { SavedListState } from '@/features/recap/recap-states';
import { savedRecapRepository } from '@/repositories/browser-saved-recap-repository';
import { roomIdFromKey } from '@/repositories/saved-recap-repository';

const savedRecapsQueryKey = (roomId: string) => ['savedRecaps', roomId] as const;

/**
 * 현재 채팅방의 저장한 이야기 (S-02 개수 F-11, S-03 목록 F-18·F-19).
 * 다시 볼 때 AI를 호출하지 않는다. 다른 창의 Side Panel에서 저장·삭제해도
 * `storage.onChanged`로 목록을 다시 읽어 맞춘다.
 */
export function useSavedRecaps(roomId: string | null) {
  const query = useQuery({
    queryKey: savedRecapsQueryKey(roomId ?? ''),
    queryFn: () => savedRecapRepository.listByRoom(roomId ?? ''),
    enabled: roomId !== null,
  });

  const list: SavedListState = query.isSuccess
    ? { status: 'SUCCESS', recaps: query.data }
    : query.isError
      ? { status: 'ERROR' }
      : { status: 'LOADING' };

  return {
    list,
    count: query.isSuccess ? query.data.length : null,
    refetch: () => void query.refetch(),
  };
}

/** chrome.storage.local 변경 → 해당 채팅방 목록 다시 읽기 (다중 창 동기화). Side Panel에 한 번만 둔다 */
export function useSavedRecapsSync() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const onChanged = (changes: Record<string, Browser.storage.StorageChange>, area: string) => {
      if (area !== 'local') return;
      for (const key of Object.keys(changes)) {
        const roomId = roomIdFromKey(key);
        if (roomId) void queryClient.invalidateQueries({ queryKey: savedRecapsQueryKey(roomId) });
      }
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => browser.storage.onChanged.removeListener(onChanged);
  }, [queryClient]);
}

/** 저장·삭제. 자동 재시도 없음(전역 mutations retry 0). 끝나면 그 채팅방 목록을 다시 읽는다 */
export function useSavedRecapMutations() {
  const queryClient = useQueryClient();
  const refresh = (roomId: string) =>
    queryClient.invalidateQueries({ queryKey: savedRecapsQueryKey(roomId) });

  const save = useMutation({
    mutationFn: (recap: GeneratedRecap) => savedRecapRepository.save(recap),
    onSettled: (_data, _error, recap) => refresh(recap.roomId),
  });
  const remove = useMutation({
    mutationFn: ({ roomId, id }: { roomId: string; id: string }) =>
      savedRecapRepository.remove(roomId, id),
    onSettled: (_data, _error, { roomId }) => refresh(roomId),
  });
  return { save: save.mutateAsync, remove: remove.mutateAsync };
}
