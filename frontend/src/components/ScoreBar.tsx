interface ScoreBarProps {
  label: string;
  score: number;
}

function colorForScore(score: number): string {
  if (score >= 85) return 'bg-green-500';
  if (score >= 55) return 'bg-amber-500';
  return 'bg-red-500';
}

export function ScoreBar({ label, score }: ScoreBarProps) {
  const clamped = Math.max(0, Math.min(100, score));
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-mono-data text-slate-500 dark:text-slate-400">{clamped.toFixed(0)}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-ink-700 overflow-hidden">
        <div
          className={`h-full rounded-full ${colorForScore(clamped)} transition-all duration-300`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
