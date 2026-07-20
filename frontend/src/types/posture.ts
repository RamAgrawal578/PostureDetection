export interface Point3D {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface JointAngles {
  neck_angle: number;
  head_tilt: number;
  shoulder_alignment: number;
  shoulder_symmetry: number;
  spine_angle: number;
  hip_alignment: number;
  hip_symmetry: number;
  left_knee_angle: number | null;
  right_knee_angle: number | null;
  left_elbow_angle: number | null;
  right_elbow_angle: number | null;
  back_inclination: number;
}

export type PostureState =
  | 'standing'
  | 'sitting'
  | 'forward_bend'
  | 'hands_raised'
  | 'squatting'
  | 'side_lean'
  | 'unknown';

export interface SubScores {
  neck_score: number;
  back_score: number;
  shoulder_score: number;
  hip_score: number;
  knee_score: number;
}

export interface ClassificationResult {
  isCorrect: boolean;
  issues: string[];
  subScores: SubScores;
  overallScore: number;
  postureState: PostureState;
  angles: JointAngles;
}

export interface LiveStats {
  session_id: string;
  elapsed_seconds: number;
  frame_count: number;
  percent_correct: number;
  percent_incorrect: number;
  overall_score: number;
  neck_score: number;
  back_score: number;
  shoulder_score: number;
  hip_score: number;
  knee_score: number;
  risk_level: 'Excellent' | 'Good' | 'Needs Improvement' | 'Poor';
  current_posture: string;
  current_issues: string[];
}
