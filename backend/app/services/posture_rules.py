"""
Rule-based ergonomic scoring engine.

No machine learning / no trained model here on purpose: every threshold below
is a documented, adjustable ergonomic heuristic operating on joint angles
already computed from MediaPipe Pose landmarks. This mirrors the logic that
runs client-side (frontend/src/lib/postureRules.ts) so the two never disagree
by more than rounding error; this copy is the "source of truth" used for the
PDF report.
"""

from __future__ import annotations

from app.models.schemas import LandmarkAngles

# ---- Ergonomic thresholds (degrees) -------------------------------------
NECK_ANGLE_GOOD = 15.0          # forward head posture beyond this = flagged
NECK_ANGLE_MODERATE = 25.0
HEAD_TILT_GOOD = 8.0
SHOULDER_ALIGNMENT_GOOD = 5.0   # left/right shoulder height difference
SHOULDER_SYMMETRY_GOOD = 8.0
SPINE_ANGLE_GOOD = 10.0         # deviation from vertical while standing
SPINE_ANGLE_SITTING_GOOD = 15.0
HIP_ALIGNMENT_GOOD = 5.0
HIP_SYMMETRY_GOOD = 8.0
BACK_INCLINATION_GOOD = 20.0
BACK_INCLINATION_FORWARD_BEND = 45.0


def _score_from_deviation(value: float, good: float, moderate_mult: float = 2.0) -> float:
    """Map an angular deviation to a 0-100 sub-score. 0 deviation -> 100."""
    moderate = good * moderate_mult
    if value <= good:
        return 100.0
    if value >= moderate:
        return max(0.0, 40.0 - (value - moderate))
    # linear interpolation between good (100) and moderate (60)
    span = moderate - good
    frac = (value - good) / span
    return 100.0 - frac * 40.0


def classify_and_score(angles: LandmarkAngles, posture_state: str) -> tuple[bool, list[str], dict[str, float]]:
    """Return (is_correct, issues, sub_scores) for a single frame's angles."""
    issues: list[str] = []

    neck_score = _score_from_deviation(abs(angles.neck_angle), NECK_ANGLE_GOOD)
    if abs(angles.neck_angle) > NECK_ANGLE_GOOD:
        issues.append("Neck angle exceeds recommended range.")
    if abs(angles.neck_angle) > NECK_ANGLE_MODERATE:
        issues.append("Forward head posture detected.")

    head_tilt_score = _score_from_deviation(abs(angles.head_tilt), HEAD_TILT_GOOD)
    if abs(angles.head_tilt) > HEAD_TILT_GOOD:
        issues.append("Head tilt detected.")

    shoulder_score = _score_from_deviation(
        max(abs(angles.shoulder_alignment), abs(angles.shoulder_symmetry) - SHOULDER_SYMMETRY_GOOD + SHOULDER_ALIGNMENT_GOOD),
        SHOULDER_ALIGNMENT_GOOD,
    )
    if abs(angles.shoulder_alignment) > SHOULDER_ALIGNMENT_GOOD:
        issues.append("Shoulders are uneven.")
    if abs(angles.shoulder_symmetry) > SHOULDER_SYMMETRY_GOOD:
        issues.append("Rounded shoulders detected.")

    spine_limit = SPINE_ANGLE_SITTING_GOOD if posture_state == "sitting" else SPINE_ANGLE_GOOD
    back_score = _score_from_deviation(abs(angles.spine_angle), spine_limit)
    if abs(angles.spine_angle) > spine_limit:
        issues.append("Back is excessively bent.")
    if abs(angles.back_inclination) > BACK_INCLINATION_FORWARD_BEND:
        issues.append("Excessive forward bending detected.")

    hip_score = _score_from_deviation(
        max(abs(angles.hip_alignment), abs(angles.hip_symmetry) - HIP_SYMMETRY_GOOD + HIP_ALIGNMENT_GOOD),
        HIP_ALIGNMENT_GOOD,
    )
    if abs(angles.hip_alignment) > HIP_ALIGNMENT_GOOD:
        issues.append("Hip alignment is uneven.")
    if abs(angles.hip_symmetry) > HIP_SYMMETRY_GOOD:
        issues.append("Weight imbalance detected between hips.")

    knee_vals = [v for v in (angles.left_knee_angle, angles.right_knee_angle) if v is not None]
    knee_score = 100.0
    if knee_vals:
        # A seated/standing knee close to 90 (sitting) or ~175-180 (standing) is fine;
        # large asymmetry between left/right knee angle signals imbalance.
        if len(knee_vals) == 2:
            asym = abs(knee_vals[0] - knee_vals[1])
            knee_score = _score_from_deviation(asym, 10.0)
            if asym > 15:
                issues.append("Uneven knee angles detected (possible weight imbalance).")

    sub_scores = {
        "neck_score": round((neck_score + head_tilt_score) / 2, 1),
        "back_score": round(back_score, 1),
        "shoulder_score": round(shoulder_score, 1),
        "hip_score": round(hip_score, 1),
        "knee_score": round(knee_score, 1),
    }

    is_correct = len(issues) == 0
    return is_correct, issues, sub_scores


def overall_score(sub_scores: dict[str, float]) -> float:
    weights = {"neck_score": 0.25, "back_score": 0.3, "shoulder_score": 0.2, "hip_score": 0.15, "knee_score": 0.1}
    total = sum(sub_scores.get(k, 100.0) * w for k, w in weights.items())
    return round(total, 1)


def risk_level(score: float) -> str:
    if score >= 90:
        return "Excellent"
    if score >= 75:
        return "Good"
    if score >= 55:
        return "Needs Improvement"
    return "Poor"


def grade(score: float) -> str:
    if score >= 95:
        return "A+"
    if score >= 85:
        return "A"
    if score >= 70:
        return "B"
    if score >= 55:
        return "C"
    return "D"
