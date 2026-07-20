import type { JointAngles, LiveStats, PostureState } from '../types/posture';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export async function startSession(): Promise<{ session_id: string }> {
  const res = await fetch(`${API_BASE}/api/session/start`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to start session');
  return res.json();
}

export async function submitFrame(
  sessionId: string,
  angles: JointAngles,
  postureState: PostureState,
  isCorrect: boolean,
  issues: string[],
): Promise<void> {
  await fetch(`${API_BASE}/api/session/frame`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: sessionId,
      timestamp: Date.now() / 1000,
      angles,
      posture_state: postureState,
      is_correct: isCorrect,
      issues,
    }),
  }).catch(() => {
    // Frame sync is best-effort; local UI already has instant client-side feedback.
  });
}

export async function getLiveStats(sessionId: string): Promise<LiveStats> {
  const res = await fetch(`${API_BASE}/api/session/${sessionId}/stats`);
  if (!res.ok) throw new Error('Failed to fetch stats');
  return res.json();
}

export async function endSession(sessionId: string): Promise<void> {
  await fetch(`${API_BASE}/api/session/${sessionId}/end`, { method: 'POST' });
}

export function reportUrl(sessionId: string): string {
  return `${API_BASE}/api/report/${sessionId}`;
}
