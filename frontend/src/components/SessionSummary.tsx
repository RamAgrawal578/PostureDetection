import type { SessionAggregate } from '../hooks/useSession';

interface SessionSummaryProps {
  aggregate: SessionAggregate;
  elapsedLabel: string;
  reportUrl: string | null;
  onRestart: () => void;
}

export function SessionSummary({ aggregate, elapsedLabel, reportUrl, onRestart }: SessionSummaryProps) {
  const pctCorrect = aggregate.frameCount > 0 ? (aggregate.correctCount / aggregate.frameCount) * 100 : 0;
  const topIssue = Object.entries(aggregate.issueTally).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'None detected';

  return (
    <div className="max-w-lg mx-auto text-center pt-16">
      <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-teal-400 mb-6">
        Session Complete
      </div>
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Session Ended</h1>
      <p className="mt-3 text-slate-600 dark:text-slate-400">
        {elapsedLabel} analyzed · {aggregate.frameCount} frames · {pctCorrect.toFixed(0)}% correct posture
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3 text-left">
        <div className="rounded-xl border border-slate-200 dark:border-ink-700 p-4">
          <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Final Score</div>
          <div className="font-mono-data text-2xl font-semibold text-teal-400">{aggregate.overallScore.toFixed(0)}/100</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-ink-700 p-4">
          <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Risk Level</div>
          <div className="font-mono-data text-2xl font-semibold text-slate-800 dark:text-slate-100">{aggregate.riskLevel}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-ink-700 p-4 col-span-2">
          <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Most Common Issue</div>
          <div className="text-sm font-medium text-slate-800 dark:text-slate-100 mt-1">{topIssue}</div>
        </div>
      </div>

      <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
        {reportUrl && (
          <a
            href={reportUrl}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-teal-500 hover:bg-teal-400 text-ink-950 font-semibold px-6 py-3 shadow-glow transition-colors"
          >
            Download PDF Report
          </a>
        )}
        <button
          onClick={onRestart}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 dark:border-ink-700 text-slate-700 dark:text-slate-200 font-medium px-6 py-3 hover:border-teal-500 hover:text-teal-500 transition-colors"
        >
          Start New Session
        </button>
      </div>
    </div>
  );
}
