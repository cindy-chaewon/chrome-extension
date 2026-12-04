import { useRef, useState } from 'react';
import { type Browser, browser } from 'wxt/browser';
import { Button } from '@/components/ui/button';
import {
  type ChatFrameRef,
  findChatFrames,
  getActiveTab,
  getPageInfo,
} from '@/features/zeta/frame-client';
import { type PageInfo, SPIKE_PORT_NAME, SpikePongSchema } from '@/features/zeta/messages';
import { CollectionCheck } from './collection-check';
import { VisibleMessagesCheck } from './visible-messages-check';

/**
 * 개발 빌드 전용 (Phase 03-1 연결 확인): 현재 탭에서 제타 페이지·채팅 iframe을 찾고,
 * 채팅 iframe과 Port로 25초 동안 PING/PONG을 주고받는다. 대화 본문은 읽지 않는다.
 */
const PORT_TEST_SECONDS = 25;

interface Snapshot {
  tabId: number | null;
  /** host 권한이 없는 사이트는 URL이 보이지 않는다(정상) */
  url: string | null;
  page: PageInfo | null;
  frames: ChatFrameRef[];
}

interface PortTest {
  status: 'RUNNING' | 'DONE' | 'DISCONNECTED';
  sent: number;
  received: number;
  seconds: number;
  error: string | null;
}

export function ZetaConnectionCheck() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [checking, setChecking] = useState(false);
  const [portTest, setPortTest] = useState<PortTest | null>(null);
  const portRef = useRef<Browser.runtime.Port | null>(null);

  const check = async () => {
    setChecking(true);
    try {
      const tab = await getActiveTab();
      const tabId = tab?.id ?? null;
      setSnapshot({
        tabId,
        url: tab?.url ?? null,
        page: tabId === null ? null : await getPageInfo(tabId),
        frames: tabId === null ? [] : await findChatFrames(tabId),
      });
    } finally {
      setChecking(false);
    }
  };

  const startPortTest = (frame: ChatFrameRef) => {
    if (snapshot?.tabId == null) return;
    portRef.current?.disconnect();
    const port = browser.tabs.connect(snapshot.tabId, {
      frameId: frame.frameId,
      name: SPIKE_PORT_NAME,
    });
    portRef.current = port;
    const startedAt = Date.now();
    let sent = 0;
    let received = 0;
    const update = (patch: Partial<PortTest>) =>
      setPortTest((current) => ({
        status: 'RUNNING',
        sent,
        received,
        seconds: Math.round((Date.now() - startedAt) / 1000),
        error: null,
        ...current,
        ...patch,
      }));
    setPortTest({ status: 'RUNNING', sent: 0, received: 0, seconds: 0, error: null });

    port.onMessage.addListener((message: unknown) => {
      if (SpikePongSchema.safeParse(message).success) {
        received += 1;
        update({ received, seconds: Math.round((Date.now() - startedAt) / 1000) });
      }
    });
    const timer = window.setInterval(() => {
      const seconds = Math.round((Date.now() - startedAt) / 1000);
      if (seconds >= PORT_TEST_SECONDS) {
        window.clearInterval(timer);
        port.disconnect();
        update({ status: 'DONE', seconds, sent, received });
        return;
      }
      sent += 1;
      port.postMessage({ type: 'PING', seq: sent });
      update({ sent, seconds });
    }, 1000);
    port.onDisconnect.addListener(() => {
      window.clearInterval(timer);
      update({
        status: 'DISCONNECTED',
        error: browser.runtime.lastError?.message ?? '프레임 쪽에서 연결이 끊겼어요.',
      });
    });
  };

  return (
    <section className="flex flex-col gap-3 p-4 text-caption">
      <h2 className="text-body-md-strong">제타 연결 확인 (Phase 03-1 · 03-3 · 03-4)</h2>
      <p className="text-muted-foreground">
        제타 채팅방 탭을 띄운 상태에서 누르세요. 확장 프로그램을 새로 고친 뒤에는 제타 탭도
        새로고침해야 Content Script가 들어가요.
      </p>
      <Button onClick={check} disabled={checking} variant="secondary">
        {checking ? '확인 중…' : '현재 탭 확인'}
      </Button>

      {snapshot && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 break-all">
          <dt className="text-muted-foreground">tabId</dt>
          <dd>{snapshot.tabId ?? '없음'}</dd>
          <dt className="text-muted-foreground">URL</dt>
          <dd>{snapshot.url ?? '보이지 않음 (제타가 아닌 탭이면 정상)'}</dd>
          <dt className="text-muted-foreground">페이지</dt>
          <dd>
            {snapshot.page
              ? `${snapshot.page.path} · 채팅 iframe run ${snapshot.page.chatFrameRunIds.length}개`
              : '응답 없음'}
          </dd>
          <dt className="text-muted-foreground">채팅 프레임</dt>
          <dd>{snapshot.frames.length}개</dd>
        </dl>
      )}

      {snapshot?.frames.map((frame) => (
        <div
          key={frame.frameId}
          className="flex flex-col gap-2 rounded-md border border-border p-3"
        >
          <p className="break-all">
            frameId {frame.frameId} · 행 {frame.rowCount}개 · {frame.visible ? '보임' : '숨김'}
            <br />
            run 일치:{' '}
            {frame.runId && snapshot.page?.chatFrameRunIds.includes(frame.runId) ? '예' : '아니요'}
            <br />
            documentId {frame.documentId ? '있음' : '없음'}
          </p>
          <Button
            variant="secondary"
            onClick={() => startPortTest(frame)}
            disabled={portTest?.status === 'RUNNING'}
          >
            Port {PORT_TEST_SECONDS}초 테스트
          </Button>
          {snapshot.tabId !== null && (
            <>
              <VisibleMessagesCheck tabId={snapshot.tabId} frameId={frame.frameId} />
              <CollectionCheck tabId={snapshot.tabId} frameId={frame.frameId} />
            </>
          )}
        </div>
      ))}

      {portTest && (
        <p role="status" className={portTest.status === 'DISCONNECTED' ? 'text-destructive' : ''}>
          Port {portTest.status} · {portTest.seconds}초 · 보냄 {portTest.sent} · 받음{' '}
          {portTest.received}
          {portTest.error && ` · ${portTest.error}`}
        </p>
      )}
    </section>
  );
}
