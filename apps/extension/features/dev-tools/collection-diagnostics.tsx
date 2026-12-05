import { getKstToday, type RequestedRange } from '@previously-on/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { connectionKey } from '@/features/zeta/collect/collection-session';
import { useActiveRoom } from '@/hooks/use-active-room';
import { useCollectionSession } from '@/hooks/use-collection-session';
import { RecapGenerationCheck } from './recap-generation-check';
import { ParseResult } from './visible-messages-check';

/**
 * 개발 빌드 전용 수집 진단 (Phase 03-4~03-6).
 * 실제 앱처럼 현재 탭의 채팅방을 따라가며(useActiveRoom) 수집 세션을 돌린다(useCollectionSession).
 * 수집 중 탭·채팅방을 바꾸면 세션이 무효화되는지(CONTEXT_CHANGED) 확인할 수 있다.
 * 시작일을 비우면 전체, 넣으면 직접 날짜(종료일을 비우면 KST 오늘).
 * 결과는 이 화면 메모리에만 두고 저장하지 않는다. 서버로 보내는 것은 "Gemini로 생성"을 눌렀을 때만이다(Phase 04, D-27).
 */
const kstTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const formatIso = (iso: string | null) => (iso ? kstTime.format(Date.parse(iso)) : '모름');

export function CollectionDiagnostics() {
  const { room, connection } = useActiveRoom();
  const { state, start, cancel } = useCollectionSession(connection);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const run = () => {
    const range: RequestedRange = startDate
      ? { type: 'CUSTOM', startDate, endDate: endDate || getKstToday() }
      : { type: 'ALL' };
    start(range);
  };

  const result = state.status === 'FINISHED' ? state.result : null;
  const judgement = result && result.status !== 'CANCELLED' ? result.judgement : null;
  const outcome = result && result.status !== 'CANCELLED' ? result.outcome : null;

  return (
    <section className="flex flex-col gap-3 p-4 text-caption">
      <h2 className="text-body-md-strong">수집 진단 (Phase 03-4 ~ 03-6)</h2>
      <p className="text-muted-foreground">
        현재 탭의 채팅방을 따라가요. 수집 중에 탭이나 채팅방을 바꾸면 CONTEXT_CHANGED로 멈춰야 해요.
      </p>
      <p role="status">
        채팅방: {room.status}
        {room.status === 'READY' &&
          ` · ${room.plotTitle ?? '제목 없음'} · ${room.roomId.slice(0, 8)}…`}
        {connection && ` · frameId ${connection.frame.frameId}`}
      </p>

      <label className="flex items-center gap-2">
        <span className="text-muted-foreground">시작일(비우면 전체)</span>
        <input
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          className="rounded-md border border-border bg-transparent px-2 py-1"
        />
      </label>
      <label className="flex items-center gap-2">
        <span className="text-muted-foreground">종료일(비우면 오늘)</span>
        <input
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          className="rounded-md border border-border bg-transparent px-2 py-1"
        />
      </label>
      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={run}
          disabled={!connection || state.status === 'RUNNING'}
        >
          수집 · 판정
        </Button>
        <Button variant="secondary" onClick={cancel} disabled={state.status !== 'RUNNING'}>
          취소
        </Button>
      </div>

      {state.status === 'RUNNING' && (
        <p role="status">
          수집 중… 스크롤 {state.progress?.steps ?? 0}회 · 모은 메시지{' '}
          {state.progress?.collected ?? 0}개
        </p>
      )}

      {result && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md border border-primary p-2">
          <dt className="text-muted-foreground">세션</dt>
          <dd className={result.status === 'READY' ? 'text-primary' : 'text-destructive'}>
            {result.status}
            {result.status === 'BLOCKED' && ` · ${result.error}`}
          </dd>
          <dt className="text-muted-foreground">범위</dt>
          <dd>
            {state.status === 'FINISHED' && state.range.type === 'CUSTOM'
              ? `${state.range.startDate} ~ ${state.range.endDate}`
              : '전체'}
          </dd>
          {outcome && (
            <>
              <dt className="text-muted-foreground">수집</dt>
              <dd>
                {outcome.stopReason} · {outcome.messages.length}개 · 스크롤 {outcome.stats.steps}회
                · {(outcome.stats.durationMs / 1000).toFixed(1)}초 · 위치 복원{' '}
                {outcome.stats.restored ? '성공' : '안 됨'}
              </dd>
            </>
          )}
          {judgement && (
            <>
              <dt className="text-muted-foreground">판정</dt>
              <dd>{judgement.verdict}</dd>
              <dt className="text-muted-foreground">근거</dt>
              <dd>
                시작 {judgement.evidence.startBoundary} · 끝 {judgement.evidence.endBoundary} · 연속{' '}
                {judgement.evidence.continuity} · 파싱 {judgement.evidence.parsing} · 날짜{' '}
                {judgement.evidence.dates}
              </dd>
            </>
          )}
          {result.status === 'READY' && (
            <>
              <dt className="text-muted-foreground">서버 입력</dt>
              <dd>
                메시지 {result.request.messages.length}개 ·{' '}
                {new Blob([JSON.stringify(result.request)]).size.toLocaleString()} bytes · 포함 기간{' '}
                {formatIso(result.coveredPeriod.startAt)} ~ {formatIso(
                  result.coveredPeriod.endAt,
                )}{' '}
              </dd>
            </>
          )}
        </dl>
      )}

      {result?.status === 'READY' && room.status === 'READY' && state.status === 'FINISHED' && (
        <RecapGenerationCheck
          // 수집 결과가 바뀌면 새로 그려 이전 생성 결과를 버린다
          key={`${connectionKey(connection)}|${result.judgement.messages.length}|${result.coveredPeriod.endAt}`}
          sessionKey={connectionKey(connection)}
          roomId={room.roomId}
          plotTitle={room.plotTitle}
          range={state.range}
          request={result.request}
          coveredPeriod={result.coveredPeriod}
        />
      )}

      {judgement && (
        <>
          <p className="text-muted-foreground">아래 목록: 선택 범위의 메시지 (서버로 보낼 대상)</p>
          <ParseResult result={{ skippedRows: 0, rows: judgement.messages }} />
        </>
      )}
    </section>
  );
}
