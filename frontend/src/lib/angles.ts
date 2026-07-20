import type { JointAngles, Point3D, PostureState } from '../types/posture';

// MediaPipe Pose (BlazePose) landmark indices we use.
// Full list: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker
export const LM = {
  NOSE: 0,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

const toDeg = (rad: number) => (rad * 180) / Math.PI;

function mid(a: Point3D, b: Point3D): Point3D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

/** Angle (deg) of vector p1->p2 measured away from the vertical axis. 0 = perfectly vertical. */
function angleFromVertical(p1: Point3D, p2: Point3D): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return toDeg(Math.atan2(Math.abs(dx), Math.abs(dy) || 1e-6));
}

/** Angle (deg) of the line p1-p2 measured away from horizontal. 0 = perfectly level. */
function angleFromHorizontal(p1: Point3D, p2: Point3D): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return toDeg(Math.atan2(Math.abs(dy), Math.abs(dx) || 1e-6));
}

/** Interior angle (deg) at `b` formed by segments b-a and b-c, e.g. an elbow or knee. */
function angleAt(a: Point3D, b: Point3D, c: Point3D): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag1 = Math.hypot(v1.x, v1.y) || 1e-6;
  const mag2 = Math.hypot(v2.x, v2.y) || 1e-6;
  const cos = Math.min(1, Math.max(-1, dot / (mag1 * mag2)));
  return toDeg(Math.acos(cos));
}

export interface AngleContext {
  angles: JointAngles;
  postureState: PostureState;
  midShoulder: Point3D;
  midHip: Point3D;
}

/**
 * Computes all ergonomic joint angles from a single frame of MediaPipe Pose
 * landmarks (normalized image coordinates, y-down). Mirrors the thresholds
 * used server-side in backend/app/services/posture_rules.py.
 */
export function computeAngles(landmarks: Point3D[]): AngleContext {
  const nose = landmarks[LM.NOSE];
  const lEar = landmarks[LM.LEFT_EAR];
  const rEar = landmarks[LM.RIGHT_EAR];
  const lSh = landmarks[LM.LEFT_SHOULDER];
  const rSh = landmarks[LM.RIGHT_SHOULDER];
  const lEl = landmarks[LM.LEFT_ELBOW];
  const rEl = landmarks[LM.RIGHT_ELBOW];
  const lWr = landmarks[LM.LEFT_WRIST];
  const rWr = landmarks[LM.RIGHT_WRIST];
  const lHip = landmarks[LM.LEFT_HIP];
  const rHip = landmarks[LM.RIGHT_HIP];
  const lKnee = landmarks[LM.LEFT_KNEE];
  const rKnee = landmarks[LM.RIGHT_KNEE];
  const lAnkle = landmarks[LM.LEFT_ANKLE];
  const rAnkle = landmarks[LM.RIGHT_ANKLE];

  const midShoulder = mid(lSh, rSh);
  const midHip = mid(lHip, rHip);
  const shoulderWidth = Math.hypot(lSh.x - rSh.x, lSh.y - rSh.y) || 1e-6;

  // Neck angle: deviation of the neck line (mid-shoulder -> nose) from vertical.
  // Larger = more forward head posture.
  const neckAngle = angleFromVertical(midShoulder, nose);

  // Head tilt (roll): deviation of the ear-to-ear line from horizontal.
  const headTilt = angleFromHorizontal(lEar, rEar);

  // Shoulder alignment: deviation of the shoulder line from horizontal (uneven shoulders).
  const shoulderAlignment = angleFromHorizontal(lSh, rSh);

  // Shoulder "symmetry" here doubles as a rounded-shoulder proxy: average forward
  // protraction of each ear relative to its shoulder, normalized by shoulder width
  // and expressed as a pseudo-angle. A neutral, upright posture keeps ears roughly
  // stacked over shoulders; rounded shoulders push the ears forward of the shoulders.
  const lProtraction = (lEar.x - lSh.x) / shoulderWidth;
  const rProtraction = (rSh.x - rEar.x) / shoulderWidth; // mirrored so "forward" is consistent sign
  const shoulderSymmetry = Math.abs((lProtraction + rProtraction) / 2) * 45;

  // Spine angle: deviation of the trunk line (mid-hip -> mid-shoulder) from vertical.
  const spineAngle = angleFromVertical(midHip, midShoulder);

  // Back inclination reuses the trunk-vertical deviation; a separate, higher
  // threshold on this same signal is what flags a full forward bend server-side.
  const backInclination = spineAngle;

  // Hip alignment: deviation of the hip line from horizontal (uneven hips).
  const hipAlignment = angleFromHorizontal(lHip, rHip);

  // Hip symmetry / weight distribution proxy: knee-line tilt relative to horizontal.
  const hipSymmetry = angleFromHorizontal(lKnee, rKnee);

  const leftKneeAngle = angleAt(lHip, lKnee, lAnkle);
  const rightKneeAngle = angleAt(rHip, rKnee, rAnkle);
  const leftElbowAngle = angleAt(lSh, lEl, lWr);
  const rightElbowAngle = angleAt(rSh, rEl, rWr);

  const angles: JointAngles = {
    neck_angle: round1(neckAngle),
    head_tilt: round1(headTilt),
    shoulder_alignment: round1(shoulderAlignment),
    shoulder_symmetry: round1(shoulderSymmetry),
    spine_angle: round1(spineAngle),
    hip_alignment: round1(hipAlignment),
    hip_symmetry: round1(hipSymmetry),
    left_knee_angle: round1(leftKneeAngle),
    right_knee_angle: round1(rightKneeAngle),
    left_elbow_angle: round1(leftElbowAngle),
    right_elbow_angle: round1(rightElbowAngle),
    back_inclination: round1(backInclination),
  };

  const postureState = classifyPostureState(angles, lWr, rWr, lSh, rSh);

  return { angles, postureState, midShoulder, midHip };
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function classifyPostureState(
  angles: JointAngles,
  lWr: Point3D, rWr: Point3D, lSh: Point3D, rSh: Point3D,
): PostureState {
  const avgKnee = ((angles.left_knee_angle ?? 180) + (angles.right_knee_angle ?? 180)) / 2;

  if (Math.abs(angles.spine_angle) > 45) return 'forward_bend';
  if (lWr.y < lSh.y && rWr.y < rSh.y) return 'hands_raised';
  if (avgKnee < 120) return 'squatting';
  if (Math.abs(angles.shoulder_alignment) > 18 && Math.abs(angles.hip_alignment) > 10) return 'side_lean';
  if (avgKnee < 160) return 'sitting';
  return 'standing';
}
