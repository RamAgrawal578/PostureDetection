interface ScoreGaugeProps {
  score: number;
  label: string;
  size?: number;
}

function colorForScore(score: number): string {
  if (score >= 90) return '#22C55E';
  if (score >= 75) return '#2DD4BF';
  if (score >= 55) return '#F59E0B';
  return '#EF4444';
}

/**
 * A vitals-monitor style radial dial. This is the page's signature element:
 * a 270-degree sweep (like an instrument gauge) rather than a generic full
 * circle progress ring, echoing the clinical-assessment framing of the app.
 */
export function ScoreGauge({ score, label, size = 220 }: ScoreGaugeProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const color = colorForScore(clamped);
  const radius = size / 2 - 14;
  const cx = size / 2;
  const cy = size / 2;
  const startAngle = 135;
  const sweep = 270;
  const endAngle = startAngle + sweep;

  const polar = (angleDeg: number) => {
    const rad = (angleDeg * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  const arcPath = (fromDeg: number, toDeg: number) => {
    const from = polar(fromDeg);
    const to = polar(toDeg);
    const large = toDeg - fromDeg > 180 ? 1 : 0;
    return `M ${from.x} ${from.y} A ${radius} ${radius} 0 ${large} 1 ${to.x} ${to.y}`;
  };

  const valueDeg = startAngle + (sweep * clamped) / 100;

  return (
    <div className="relative flex flex-col items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-0">
        <path d={arcPath(startAngle, endAngle)} fill="none" stroke="currentColor" className="text-ink-700 dark:text-ink-700" strokeWidth={10} strokeLinecap="round" />
        <path d={arcPath(startAngle, valueDeg)} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" style={{ transition: 'all 0.4s ease' }} />
        {/* tick marks */}
        {Array.from({ length: 11 }).map((_, i) => {
          const t = startAngle + (sweep * i) / 10;
          const outer = { x: cx + (radius + 10) * Math.cos((t * Math.PI) / 180), y: cy + (radius + 10) * Math.sin((t * Math.PI) / 180) };
          const inner = { x: cx + (radius + 3) * Math.cos((t * Math.PI) / 180), y: cy + (radius + 3) * Math.sin((t * Math.PI) / 180) };
          return <line key={i} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="currentColor" className="text-slate-400 dark:text-ink-700" strokeWidth={1.5} />;
        })}
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-mono-data text-4xl font-semibold" style={{ color }}>
          {clamped.toFixed(0)}
        </span>
        <span className="text-[11px] uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 mt-1">{label}</span>
      </div>
    </div>
  );
}
