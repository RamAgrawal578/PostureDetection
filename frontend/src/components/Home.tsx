interface HomeProps {
  onStart: () => void;
  loading: boolean;
  errorMessage: string | null;
}

export function Home({ onStart, loading, errorMessage }: HomeProps) {
  return (
    <div className="max-w-2xl mx-auto text-center pt-16 pb-8">
      <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-teal-400 mb-6">
        Final Year Project · Real-Time Ergonomics
      </div>
      <h1 className="font-display text-4xl sm:text-5xl font-bold text-slate-900 dark:text-white leading-tight">
        Human Posture Detection &amp;<br className="hidden sm:block" /> Ergonomic Assessment
      </h1>
      <p className="mt-5 text-slate-600 dark:text-slate-400 text-base leading-relaxed max-w-xl mx-auto">
        PostureGuard watches your joint angles in real time through your webcam — neck,
        spine, shoulders, hips, and knees — and tells you, frame by frame, whether your
        posture meets ergonomic standards. Nothing is recorded, uploaded, or stored:
        everything runs locally in this browser tab for the length of your session.
      </p>

      <button
        onClick={onStart}
        disabled={loading}
        className="mt-9 inline-flex items-center gap-2 rounded-full bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-ink-950 font-semibold px-7 py-3.5 shadow-glow transition-colors"
      >
        {loading ? 'Starting…' : 'Start Camera'}
        {!loading && <span aria-hidden>→</span>}
      </button>

      {errorMessage && (
        <p className="mt-4 text-sm text-red-500 max-w-md mx-auto">{errorMessage}</p>
      )}

      <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left">
        {[
          ['No login', 'Nothing to sign up for — open and go.'],
          ['No storage', 'No video, images, or history saved anywhere.'],
          ['Rule-based', 'Transparent joint-angle geometry, not a black box.'],
          ['Live PDF', 'Download a full session report the moment you stop.'],
        ].map(([title, desc]) => (
          <div key={title} className="rounded-xl border border-slate-200 dark:border-ink-700 p-3.5">
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
