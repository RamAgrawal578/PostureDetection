interface StatCardProps {
  label: string;
  value: string;
  sublabel?: string;
  accent?: 'teal' | 'green' | 'amber' | 'red' | 'neutral';
}

const ACCENTS: Record<string, string> = {
  teal: 'text-teal-400',
  green: 'text-green-400',
  amber: 'text-amber-400',
  red: 'text-red-400',
  neutral: 'text-slate-700 dark:text-slate-200',
};

export function StatCard({ label, value, sublabel, accent = 'neutral' }: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-ink-700 bg-white/70 dark:bg-ink-900/70 backdrop-blur px-4 py-3">
      <div className="text-[11px] uppercase tracking-[0.15em] text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`font-mono-data text-2xl font-semibold mt-1 ${ACCENTS[accent]}`}>{value}</div>
      {sublabel && <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{sublabel}</div>}
    </div>
  );
}
