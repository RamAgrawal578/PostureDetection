import { useCallback, useEffect, useRef, useState } from 'react';
import { usePostureDetection } from './hooks/usePostureDetection';
import { useSession } from './hooks/useSession';
import { Home } from './components/Home';
import { CameraView } from './components/CameraView';
import { Dashboard } from './components/Dashboard';
import { SessionSummary } from './components/SessionSummary';
import { ThemeToggle } from './components/ThemeToggle';

type Stage = 'home' | 'live' | 'ended';

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const [stage, setStage] = useState<Stage>('home');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [reportLink, setReportLink] = useState<string | null>(null);
  const tickRef = useRef<number | null>(null);

  const { begin, recordFrame, finish, aggregate, startedAt } = useSession();
  const { videoRef, canvasRef, status, errorMessage, result, fps, start, stop } = usePostureDetection(recordFrame);

  useEffect(() => {
    if (stage === 'live' && startedAt) {
      tickRef.current = window.setInterval(() => {
        setElapsedSeconds((Date.now() - startedAt) / 1000);
      }, 500);
      return () => {
        if (tickRef.current) window.clearInterval(tickRef.current);
      };
    }
  }, [stage, startedAt]);

  const handleStart = useCallback(async () => {
    await begin();
    setStage('live');
    await start();
  }, [begin, start]);

  const handleEnd = useCallback(async () => {
    stop();
    const url = await finish();
    setReportLink(url);
    setStage('ended');
  }, [stop, finish]);

  const handleRestart = useCallback(() => {
    setStage('home');
    setElapsedSeconds(0);
    setReportLink(null);
  }, []);

  const elapsedLabel = formatElapsed(elapsedSeconds);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-ink-950 text-slate-900 dark:text-slate-100 transition-colors">
      <header className="sticky top-0 z-10 border-b border-slate-200 dark:border-ink-700 bg-slate-50/80 dark:bg-ink-950/80 backdrop-blur">
        <div className="max-w-6xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-teal-500/15 border border-teal-500/40 flex items-center justify-center text-teal-400 text-sm font-bold">
              P
            </div>
            <span className="font-display font-semibold tracking-tight">PostureGuard</span>
          </div>
          <div className="flex items-center gap-3">
            {stage === 'live' && (
              <button
                onClick={handleEnd}
                className="rounded-full bg-red-500/10 border border-red-500/40 text-red-500 dark:text-red-400 text-xs font-semibold px-4 py-1.5 hover:bg-red-500/20 transition-colors"
              >
                End Session
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 pb-16">
        {stage === 'home' && (
          <Home
            onStart={handleStart}
            loading={status === 'loading-model' || status === 'requesting-camera'}
            errorMessage={errorMessage}
          />
        )}

        {stage === 'live' && (
          <div className="grid lg:grid-cols-[1fr_360px] gap-5 pt-6">
            <CameraView
              videoRef={videoRef}
              canvasRef={canvasRef}
              status={status}
              result={result}
              fps={fps}
              elapsedLabel={elapsedLabel}
            />
            <Dashboard aggregate={aggregate} elapsedLabel={elapsedLabel} />
          </div>
        )}

        {stage === 'ended' && (
          <SessionSummary
            aggregate={aggregate}
            elapsedLabel={elapsedLabel}
            reportUrl={reportLink}
            onRestart={handleRestart}
          />
        )}
      </main>
    </div>
  );
}
