import type { RefObject } from 'react';
import type { ClassificationResult } from '../types/posture';
import type { CameraStatus } from '../hooks/usePostureDetection';

interface CameraViewProps {
  videoRef: RefObject<HTMLVideoElement>;
  canvasRef: RefObject<HTMLCanvasElement>;
  status: CameraStatus;
  result: ClassificationResult | null;
  fps: number;
  elapsedLabel: string;
}

const STATUS_LABEL: Record<CameraStatus, string> = {
  idle: 'Idle',
  'loading-model': 'Loading pose model…',
  'requesting-camera': 'Requesting camera…',
  live: 'Live',
  error: 'Error',
};

export function CameraView({ videoRef, canvasRef, status, result, fps, elapsedLabel }: CameraViewProps) {
  const isCorrect = result?.isCorrect ?? true;
  const borderColor = status !== 'live' ? 'border-ink-700' : isCorrect ? 'border-green-500' : 'border-red-500';
  const glow = status === 'live' ? (isCorrect ? 'shadow-[0_0_40px_-8px_rgba(34,197,94,0.45)]' : 'shadow-[0_0_40px_-8px_rgba(239,68,68,0.45)]') : '';

  return (
    <div className={`relative rounded-2xl overflow-hidden border-2 ${borderColor} ${glow} bg-ink-950 grid-backdrop transition-colors duration-300`}>
      <div className="relative aspect-video w-full">
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover -scale-x-100" playsInline muted />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full -scale-x-100" />

        {status !== 'live' && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink-950/70">
            <span className="text-slate-300 text-sm tracking-wide">{STATUS_LABEL[status]}</span>
          </div>
        )}

        {status === 'live' && (
          <>
            <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/50 backdrop-blur px-3 py-1.5">
              <span className={`h-2 w-2 rounded-full ${isCorrect ? 'bg-green-400' : 'bg-red-400'} animate-pulse`} />
              <span className="text-xs font-medium text-white">
                {isCorrect ? 'Correct Posture' : 'Incorrect Posture'}
              </span>
            </div>

            <div className="absolute top-3 right-3 flex gap-2 font-mono-data text-[11px] text-slate-200">
              <span className="rounded-full bg-black/50 backdrop-blur px-2.5 py-1">{fps} FPS</span>
              <span className="rounded-full bg-black/50 backdrop-blur px-2.5 py-1">{elapsedLabel}</span>
            </div>

            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5">
              <span className="rounded-md bg-black/50 backdrop-blur px-2 py-1 text-[11px] text-teal-300 capitalize">
                {result?.postureState.replace('_', ' ') ?? 'detecting…'}
              </span>
              {!isCorrect &&
                result?.issues.slice(0, 2).map((issue) => (
                  <span key={issue} className="rounded-md bg-red-500/20 border border-red-500/40 backdrop-blur px-2 py-1 text-[11px] text-red-200">
                    {issue}
                  </span>
                ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
