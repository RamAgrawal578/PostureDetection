import { useCallback, useRef, useState } from 'react';
import { startSession, submitFrame, endSession, reportUrl } from '../lib/api';
import { riskLevel } from '../lib/postureRules';
import type { ClassificationResult, SubScores } from '../types/posture';

export interface SessionAggregate {
  frameCount: number;
  correctCount: number;
  incorrectCount: number;
  overallScore: number;
  subScores: SubScores;
  riskLevel: string;
  currentPosture: string;
  currentIssues: string[];
  issueTally: Record<string, number>;
}

const EMPTY_SUB_SCORES: SubScores = { neck_score: 100, back_score: 100, shoulder_score: 100, hip_score: 100, knee_score: 100 };

const emptyAggregate: SessionAggregate = {
  frameCount: 0,
  correctCount: 0,
  incorrectCount: 0,
  overallScore: 100,
  subScores: EMPTY_SUB_SCORES,
  riskLevel: 'Excellent',
  currentPosture: 'unknown',
  currentIssues: [],
  issueTally: {},
};

const SYNC_INTERVAL_MS = 1000;

export function useSession() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [aggregate, setAggregate] = useState<SessionAggregate>(emptyAggregate);
  const lastSyncRef = useRef(0);
  const scoreHistoryRef = useRef<number[]>([]);

  const begin = useCallback(async () => {
    const { session_id } = await startSession();
    setSessionId(session_id);
    setStartedAt(Date.now());
    setAggregate(emptyAggregate);
    scoreHistoryRef.current = [];
    lastSyncRef.current = 0;
    return session_id;
  }, []);

  const recordFrame = useCallback(
    (r: ClassificationResult) => {
      setAggregate((prev) => {
        const issueTally = { ...prev.issueTally };
        for (const issue of r.issues) issueTally[issue] = (issueTally[issue] ?? 0) + 1;
        return {
          frameCount: prev.frameCount + 1,
          correctCount: prev.correctCount + (r.isCorrect ? 1 : 0),
          incorrectCount: prev.incorrectCount + (r.isCorrect ? 0 : 1),
          overallScore: r.overallScore,
          subScores: r.subScores,
          riskLevel: riskLevel(r.overallScore),
          currentPosture: r.postureState,
          currentIssues: r.issues,
          issueTally,
        };
      });
      scoreHistoryRef.current.push(r.overallScore);
      if (scoreHistoryRef.current.length > 300) scoreHistoryRef.current.shift();

      const now = performance.now();
      if (sessionId && now - lastSyncRef.current > SYNC_INTERVAL_MS) {
        lastSyncRef.current = now;
        submitFrame(sessionId, r.angles, r.postureState, r.isCorrect, r.issues);
      }
    },
    [sessionId],
  );

  const finish = useCallback(async () => {
    if (!sessionId) return null;
    await endSession(sessionId);
    return reportUrl(sessionId);
  }, [sessionId]);

  return { sessionId, startedAt, aggregate, begin, recordFrame, finish };
}
