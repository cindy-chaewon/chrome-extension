import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { debugParseVisibleMessages } from '@/features/zeta/frame-client';
import type { DebugVisibleMessages } from '@/features/zeta/messages';

/**
 * 개발 빌드 전용 (Phase 03-3 파서 확인): 채팅 iframe에 지금 그려진 메시지 행을 파싱한 결과를 보여 준다.
 * 실제 화면과 화자·역할·문단 종류를 대조하기 위한 것이다. 결과는 이 화면 메모리에만 두고 저장·전송하지 않는다.
 */
const PREVIEW_LENGTH = 40;

const kstTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export function VisibleMessagesCheck({ tabId, frameId }: { tabId: number; frameId: number }) {
  const [result, setResult] = useState<DebugVisibleMessages | null | 'FAILED'>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      setResult((await debugParseVisibleMessages(tabId, frameId)) ?? 'FAILED');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" onClick={run} disabled={loading}>
        {loading ? '읽는 중…' : '보이는 메시지 파싱 (03-3)'}
      </Button>
      {result === 'FAILED' && <p className="text-destructive">응답 없음 또는 형식 오류</p>}
      {result && result !== 'FAILED' && <ParseResult result={result} />}
    </div>
  );
}

export function ParseResult({ result }: { result: DebugVisibleMessages }) {
  const blocks = result.rows.flatMap((row) => row.blocks);
  const paragraphs = blocks.flatMap((block) => block.paragraphs);
  const count = <T extends string>(values: T[]) =>
    Object.entries(
      values.reduce<Record<string, number>>((acc, value) => {
        acc[value] = (acc[value] ?? 0) + 1;
        return acc;
      }, {}),
    )
      .map(([key, value]) => `${key} ${value}`)
      .join(' · ');

  return (
    <div className="flex flex-col gap-2">
      <p role="status">
        메시지 {result.rows.length}개 · 건너뛴 행 {result.skippedRows} · 시각 복원{' '}
        {result.rows.filter((row) => row.time.status === 'OK').length}/{result.rows.length} · 읽지
        못한 부분 있음 {result.rows.filter((row) => row.hasUnparsedContent).length} · 그림 메시지{' '}
        {result.rows.filter((row) => row.imageOnly).length}
        <br />
        역할: {count(blocks.map((block) => block.role)) || '없음'}
        <br />
        문단: {count(paragraphs.map((paragraph) => paragraph.kind)) || '없음'}
      </p>
      <ol className="flex flex-col gap-2">
        {result.rows.map((row, position) => (
          <li
            key={row.messageId}
            className={`rounded-md border p-2 ${row.hasUnparsedContent ? 'border-destructive' : 'border-border'}`}
          >
            <p className="text-muted-foreground">
              {/* 행 index는 이전 대화를 더 불러오면 다시 매겨진다. 목록 순서와 따로 보여 준다 */}#
              {position + 1} (행 {row.observedIndex}) ·{' '}
              {row.time.status === 'OK'
                ? kstTime.format(row.time.epochMs)
                : `시각 ${row.time.reason}`}
              {row.hasUnparsedContent && ' · 읽지 못한 부분 있음'}
              {row.imageOnly && ' · 그림 메시지(생성에서 제외)'}
            </p>
            {row.blocks.map((block, blockIndex) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 순서가 바뀌지 않는 읽기 전용 목록
              <div key={blockIndex} className="mt-1">
                <p className="font-medium">
                  {block.role} · {block.speaker ?? '화자 없음'}
                </p>
                <ul>
                  {block.paragraphs.map((paragraph, paragraphIndex) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: 순서가 바뀌지 않는 읽기 전용 목록
                    <li key={paragraphIndex} className="break-all">
                      <span className="text-primary">[{paragraph.kind}]</span>{' '}
                      {paragraph.text.slice(0, PREVIEW_LENGTH)}
                      {paragraph.text.length > PREVIEW_LENGTH && `… (${paragraph.text.length}자)`}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}
