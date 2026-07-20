import type { ClassificationResult, JointAngles, PostureState, SubScores } from '../types/posture';

// Mirrors backend/app/services/posture_rules.py exactly (kept in sync manually).
// This runs in-browser so the on-screen red/green feedback is instant; the
// backend recomputes the same thing from the submitted angles so the final
// PDF report is always self-consistent with server-side logic.

const NECK_ANGLE_GOOD = 15;
const NECK_ANGLE_MODERATE = 25;
const HEAD_TILT_GOOD = 8;
const SHOULDER_ALIGNMENT_GOOD = 5;
const SHOULDER_SYMMETRY_GOOD = 8;
const SPINE_ANGLE_GOOD = 10;
const SPINE_ANGLE_SITTING_GOOD = 15;
const HIP_ALIGNMENT_GOOD = 5;
const HIP_SYMMETRY_GOOD = 8;
const BACK_INCLINATION_FORWARD_BEND = 45;

function scoreFromDeviation(value: number, good: number, moderateMult = 2.0): number {
  const moderate = good * moderateMult;
  if (value <= good) return 100;
  if (value >= moderate) return Math.max(0, 40 - (value - moderate));
  const span = moderate - good;
  const frac = (value - good) / span;
  return 100 - frac * 40;
}

export function classify(angles: JointAngles, postureState: PostureState): ClassificationResult {
  const issues: string[] = [];

  const neckScore = scoreFromDeviation(Math.abs(angles.neck_angle), NECK_ANGLE_GOOD);
  if (Math.abs(angles.neck_angle) > NECK_ANGLE_GOOD) issues.push('Neck angle exceeds recommended range.');
  if (Math.abs(angles.neck_angle) > NECK_ANGLE_MODERATE) issues.push('Forward head posture detected.');

  const headTiltScore = scoreFromDeviation(Math.abs(angles.head_tilt), HEAD_TILT_GOOD);
  if (Math.abs(angles.head_tilt) > HEAD_TILT_GOOD) issues.push('Head tilt detected.');

  const shoulderScore = scoreFromDeviation(
    Math.max(Math.abs(angles.shoulder_alignment), Math.abs(angles.shoulder_symmetry) - SHOULDER_SYMMETRY_GOOD + SHOULDER_ALIGNMENT_GOOD),
    SHOULDER_ALIGNMENT_GOOD,
  );
  if (Math.abs(angles.shoulder_alignment) > SHOULDER_ALIGNMENT_GOOD) issues.push('Shoulders are uneven.');
  if (Math.abs(angles.shoulder_symmetry) > SHOULDER_SYMMETRY_GOOD) issues.push('Rounded shoulders detected.');

  const spineLimit = postureState === 'sitting' ? SPINE_ANGLE_SITTING_GOOD : SPINE_ANGLE_GOOD;
  const backScore = scoreFromDeviation(Math.abs(angles.spine_angle), spineLimit);
  if (Math.abs(angles.spine_angle) > spineLimit) issues.push('Back is excessively bent.');
  if (Math.abs(angles.back_inclination) > BACK_INCLINATION_FORWARD_BEND) issues.push('Excessive forward bending detected.');

  const hipScore = scoreFromDeviation(
    Math.max(Math.abs(angles.hip_alignment), Math.abs(angles.hip_symmetry) - HIP_SYMMETRY_GOOD + HIP_ALIGNMENT_GOOD),
    HIP_ALIGNMENT_GOOD,
  );
  if (Math.abs(angles.hip_alignment) > HIP_ALIGNMENT_GOOD) issues.push('Hip alignment is uneven.');
  if (Math.abs(angles.hip_symmetry) > HIP_SYMMETRY_GOOD) issues.push('Weight imbalance detected between hips.');

  let kneeScore = 100;
  if (angles.left_knee_angle != null && angles.right_knee_angle != null) {
    const asym = Math.abs(angles.left_knee_angle - angles.right_knee_angle);
    kneeScore = scoreFromDeviation(asym, 10);
    if (asym > 15) issues.push('Uneven knee angles detected (possible weight imbalance).');
  }

  const subScores: SubScores = {
    neck_score: round1((neckScore + headTiltScore) / 2),
    back_score: round1(backScore),
    shoulder_score: round1(shoulderScore),
    hip_score: round1(hipScore),
    knee_score: round1(kneeScore),
  };

  const overallScore = round1(
    subScores.neck_score * 0.25 +
    subScores.back_score * 0.3 +
    subScores.shoulder_score * 0.2 +
    subScores.hip_score * 0.15 +
    subScores.knee_score * 0.1,
  );

  return {
    isCorrect: issues.length === 0,
    issues,
    subScores,
    overallScore,
    postureState,
    angles,
  };
}

export function riskLevel(score: number): 'Excellent' | 'Good' | 'Needs Improvement' | 'Poor' {
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Good';
  if (score >= 55) return 'Needs Improvement';
  return 'Poor';
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}
