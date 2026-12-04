import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { fetchHealth } from '@/lib/api-client';
import { API_BASE_URL } from '@/lib/config';

/**
 * 개발 환경 검증 전용: NestJS GET /health 연결 상태를 확인한다.
 * 버튼을 눌렀을 때만 요청한다 (enabled: false + refetch).
 */
export function ServerHealthCheck() {
  const { data, error, isFetching, isError, isSuccess, refetch } = useQuery({
    queryKey: ['dev', 'health'],
    queryFn: ({ signal }) => fetchHealth(signal),
    enabled: false,
  });

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-medium">개발 환경 연결 상태</h2>
        <p className="text-xs break-all text-muted-foreground">{API_BASE_URL}</p>
      </div>

      <Button onClick={() => refetch()} disabled={isFetching} variant="outline">
        {isFetching ? '확인 중…' : '서버 연결 확인'}
      </Button>

      <p role="status" aria-live="polite" className="text-sm">
        {isFetching && <span className="text-muted-foreground">요청 중입니다.</span>}
        {!isFetching && isSuccess && (
          <span className="text-primary">
            연결 성공: {data.service} ({data.status})
          </span>
        )}
        {!isFetching && isError && (
          <span className="text-destructive">연결 실패: {error.message}</span>
        )}
      </p>
    </section>
  );
}
