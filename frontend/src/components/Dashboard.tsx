import { ScoreGauge } from './ScoreGauge';
import { ScoreBar } from './ScoreBar';
import { StatCard } from './StatCard';
import type { SessionAggregate } from '../hooks/useSession';

interface DashboardProps {
  aggregate: SessionAggregate;
  elapsedLabel: string;
}

const RISK_ACCENT: Record<string, 'green' | 'teal' | 'amber' | 'red'> = {
  Excellent: 'green',
  Good: 'teal',
  'Needs Improvement': 'amber',
  Poor: 'red',
};

export function Dashboard({ aggregate, elapsedLabel }: DashboardProps) {
  const pctCorrect = aggregate.frameCount > 0 ? (aggregate.correctCount / aggregate.frameCount) * 100 : 100;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-ink-700 bg-white/70 dark:bg-ink-900/70 backdrop-blur p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.15em] text-slate-500 dark:text-slate-400">
          Live Dashboard
        </h2>
        <span
          className={`text-[11px] font-medium rounded-full px-2.5 py-1 border ${
            RISK_ACCENT[aggregate.riskLevel] === 'green'
              ? 'text-green-400 border-green-500/30 bg-green-500/10'
              : RISK_ACCENT[aggregate.riskLevel] === 'teal'
              ? 'text-teal-400 border-teal-500/30 bg-teal-500/10'
              : RISK_ACCENT[aggregate.riskLevel] === 'amber'
              ? 'text-amber-400 border-amber-500/30 bg-amber-500/10'
              : 'text-red-400 border-red-500/30 bg-red-500/10'
          }`}
        >
          {aggregate.riskLevel}
        </span>
      </div>

      <div className="flex justify-center">
        <ScoreGauge score={aggregate.overallScore} label="Posture Score" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Current Posture" value={aggregate.currentPosture.replace('_', ' ')} accent="teal" />
        <StatCard label="Session Time" value={elapsedLabel} accent="neutral" />
        <StatCard label="Frames Analyzed" value={String(aggregate.frameCount)} accent="neutral" />
        <StatCard label="Correct Posture" value={`${pctCorrect.toFixed(0)}%`} accent={pctCorrect >= 75 ? 'green' : pctCorrect >= 50 ? 'amber' : 'red'} />
      </div>

      <div className="flex flex-col gap-3 pt-1">
        <ScoreBar label="Neck" score={aggregate.subScores.neck_score} />
        <ScoreBar label="Back / Spine" score={aggregate.subScores.back_score} />
        <ScoreBar label="Shoulders" score={aggregate.subScores.shoulder_score} />
        <ScoreBar label="Hips" score={aggregate.subScores.hip_score} />
        <ScoreBar label="Knees" score={aggregate.subScores.knee_score} />
      </div>

      {aggregate.currentIssues.length > 0 && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2.5">
          <div className="text-[11px] uppercase tracking-wide text-red-400 mb-1">Active Issues</div>
          <ul className="text-xs text-red-300 space-y-0.5 list-disc list-inside">
            {aggregate.currentIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
