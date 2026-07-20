"""
Pydantic data models shared across the FastAPI backend.

The frontend runs MediaPipe Pose (via @mediapipe/tasks-vision, WASM) directly
in the browser against the live webcam feed. This is a deliberate engineering
choice: streaming raw video frames to a Python backend for every frame would
add HTTP/WebSocket round-trip latency and make the required 30 FPS+ real-time
target unreachable. Running the pose model client-side keeps the whole
pipeline local to the browser (no video ever leaves the machine, satisfying
the "no cloud storage / no recording" requirement) and gives true real-time
feedback.

The backend's job is everything that benefits from a real server process:
- receiving lightweight per-frame *metrics* (joint angles + classification,
  not images) so it can aggregate a session,
- running the same rule-based ergonomic engine server-side for a canonical
  score (so the score the PDF reports always matches server logic, not
  whatever the client happened to compute),
- generating the end-of-session PDF report with ReportLab.
"""

from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field


class LandmarkAngles(BaseModel):
    """Joint angles (degrees) computed client-side from MediaPipe Pose landmarks."""

    neck_angle: float
    head_tilt: float
    shoulder_alignment: float
    shoulder_symmetry: float
    spine_angle: float
    hip_alignment: float
    hip_symmetry: float
    left_knee_angle: Optional[float] = None
    right_knee_angle: Optional[float] = None
    left_elbow_angle: Optional[float] = None
    right_elbow_angle: Optional[float] = None
    back_inclination: float


class SessionStartResponse(BaseModel):
    session_id: str
    started_at: str


class FrameReading(BaseModel):
    """One posture sample sent from the browser, roughly once per second."""

    session_id: str
    timestamp: float  # seconds since epoch, client clock
    angles: LandmarkAngles
    posture_state: str  # e.g. "standing", "sitting", "forward_bend", "unknown"
    is_correct: bool
    issues: list[str] = Field(default_factory=list)


class FrameReadingAck(BaseModel):
    accepted: bool
    overall_score: float
    risk_level: str


class LiveStats(BaseModel):
    session_id: str
    elapsed_seconds: float
    frame_count: int
    percent_correct: float
    percent_incorrect: float
    overall_score: float
    neck_score: float
    back_score: float
    shoulder_score: float
    hip_score: float
    knee_score: float
    risk_level: str
    current_posture: str
    current_issues: list[str]


class EndSessionRequest(BaseModel):
    session_id: str
