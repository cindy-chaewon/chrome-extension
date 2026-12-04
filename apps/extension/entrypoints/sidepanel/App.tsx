import { ServerHealthCheck } from '@/features/dev-tools/server-health-check';

export default function App() {
  return (
    <main className="flex min-h-screen flex-col gap-8 bg-background p-6 text-foreground">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">PREVIOUSLY ON</h1>
        <p className="text-sm text-muted-foreground">내가 만들어 온 이야기를 다시 만나다.</p>
      </header>

      {/* 개발 환경 검증용. 최종 사용자 화면에는 노출하지 않는다. */}
      <ServerHealthCheck />
    </main>
  );
}
