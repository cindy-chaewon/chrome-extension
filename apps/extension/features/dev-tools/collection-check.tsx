import { getKstToday, type RequestedRange } from '@previously-on/shared';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { kstDateStartEpochMs } from '@/features/zeta/collect/kst-time';
import { toRecapInput } from '@/features/zeta/collect/to-recap-input';
import { judgeCollection } from '@/features/zeta/collect/verdict';
import {
  type FrameCollection,
  type FrameCollectResult,
  startFrameCollection,
} from '@/features/zeta/frame-client';
import { ParseResult } from './visible-messages-check';

/**
 * 개발 빌드 전용 (Phase 03-4·03-5 확인): 채팅 프레임에서 자동 스크롤 수집을 돌리고,
 * 범위 필터·완료 판정·서버 입력 변환 결과를 보여 준다.
 * 시작일을 비우면 전체, 넣으면 직접 날짜(종료일을 비우면 KST 오늘).
 * 결과는 이 화면 메모리에만 두고 저장·전송하지 않는다(서버 요청을 만들기만 하고 보내지 않는다).
 */
const kstTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function CollectionCheck({ tabId, frameId }: { tabId: number; frameId: number }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [range, setRange] = useState<RequestedRange>({ type: 'ALL' });
  const [progress, setProgress] = useState<{ steps: number; collected: number } | null>(null);
  const [result, setResult] = useState<FrameCollectResult | null>(null);
  const [running, setRunning] = useState(false);
  const collection = useRef<FrameCollection | null>(null);

  // 화면을 떠나면 진행 중인 수집을 멈춘다(프레임이 스크롤을 되돌린다)
  useEffect(() => () => collection.current?.cancel(), []);

  const start = async () => {
    collection.current?.cancel();
    setResult(null);
    setProgress(null);
    setRunning(true);
    setRange(
      startDate
        ? { type: 'CUSTOM', startDate, endDate: endDate || getKstToday() }
        : { type: 'ALL' },
    );
    const current = startFrameCollection(tabId, frameId, {
      stopBeforeEpochMs: startDate ? kstDateStartEpochMs(startDate) : null,
      onProgress: setProgress,
    });
    collection.current = current;
    const value = await current.result;
    if (collection.current !== current) return;
    setResult(value);
    setRunning(false);
  };

  const cancel = () => {
    collection.current?.cancel();
  };

  const outcome = result?.status === 'RESULT' ? result.outcome : null;
  const times = outcome?.messages.flatMap((m) => (m.time.status === 'OK' ? [m.time.epochMs] : []));
  const judgement = outcome ? judgeCollection(outcome, range) : null;
  const input = judgement ? toRecapInput(judgement) : null;

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-2">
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
        <Button className="flex-1" onClick={start} disabled={running}>
          자동 수집 · 판정 (03-4·03-5)
        </Button>
        <Button variant="secondary" onClick={cancel} disabled={!running}>
          취소
        </Button>
      </div>
      {running && (
        <p role="status">
          수집 중… 스크롤 {progress?.steps ?? 0}회 · 모은 메시지 {progress?.collected ?? 0}개
        </p>
      )}
      {result && result.status !== 'RESULT' && (
        <p className="text-destructive">
          {result.status === 'CANCELLED'
            ? '취소함 (프레임이 스크롤을 되돌림)'
            : `실패: ${result.reason}`}
        </p>
      )}
      {outcome && (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md border border-border p-2">
            <dt className="text-muted-foreground">상태</dt>
            <dd>
              {outcome.status} · {outcome.stopReason}
            </dd>
            <dt className="text-muted-foreground">근거</dt>
            <dd>
              시작 {outcome.evidence.startBoundary} · 끝 {outcome.evidence.endBoundary} · 연속{' '}
              {outcome.evidence.continuity}
              {outcome.contentChanged && ' · 내용 바뀜'}
            </dd>
            <dt className="text-muted-foreground">통계</dt>
            <dd>
              메시지 {outcome.messages.length}개 · 스크롤 {outcome.stats.steps}회 ·{' '}
              {(outcome.stats.durationMs / 1000).toFixed(1)}초 · 위치 복원{' '}
              {outcome.stats.restored ? '성공' : '안 됨'} · 수집 중 새 메시지{' '}
              {outcome.stats.newAfterStart}
            </dd>
            <dt className="text-muted-foreground">수집 기간</dt>
            <dd>
              {times && times.length > 0
                ? `${kstTime.format(Math.min(...times))} ~ ${kstTime.format(Math.max(...times))}`
                : '없음'}
            </dd>
          </dl>
          {judgement && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md border border-primary p-2">
              <dt className="text-muted-foreground">범위</dt>
              <dd>{range.type === 'ALL' ? '전체' : `${range.startDate} ~ ${range.endDate}`}</dd>
              <dt className="text-muted-foreground">판정</dt>
              <dd
                className={judgement.verdict === 'COMPLETE' ? 'text-primary' : 'text-destructive'}
              >
                {judgement.verdict} · 오류 {judgement.error ?? '없음'}
              </dd>
              <dt className="text-muted-foreground">근거</dt>
              <dd>
                시작 {judgement.evidence.startBoundary} · 끝 {judgement.evidence.endBoundary} · 연속{' '}
                {judgement.evidence.continuity} · 파싱 {judgement.evidence.parsing} · 날짜{' '}
                {judgement.evidence.dates}
              </dd>
              <dt className="text-muted-foreground">서버 입력</dt>
              <dd>
                {input?.status === 'READY'
                  ? `메시지 ${input.request.messages.length}개 · ${new Blob([JSON.stringify(input.request)]).size.toLocaleString()} bytes · 포함 기간 ${input.coveredPeriod.startAt ? kstTime.format(Date.parse(input.coveredPeriod.startAt)) : '모름'} ~ ${input.coveredPeriod.endAt ? kstTime.format(Date.parse(input.coveredPeriod.endAt)) : '모름'} (보내지 않음)`
                  : `만들지 않음 (${input?.status === 'BLOCKED' ? input.reason : ''})`}
              </dd>
            </dl>
          )}
          <p className="text-muted-foreground">아래 목록: 선택 범위의 메시지 (서버로 보낼 대상)</p>
          <ParseResult result={{ skippedRows: 0, rows: judgement?.messages ?? [] }} />
        </>
      )}
    </div>
  );
}
