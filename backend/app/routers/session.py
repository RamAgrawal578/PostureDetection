from __future__ import annotations

import time

from fastapi import APIRouter, HTTPException

from app.models.schemas import (
    SessionStartResponse, FrameReading, FrameReadingAck, LiveStats,
)
from app.services.session_store import store
from app.services.posture_rules import overall_score, risk_level

router = APIRouter(prefix="/api/session", tags=["session"])


@router.post("/start", response_model=SessionStartResponse)
def start_session() -> SessionStartResponse:
    session = store.create()
    return SessionStartResponse(
        session_id=session.session_id,
        started_at=str(session.started_at),
    )


@router.post("/frame", response_model=FrameReadingAck)
def submit_frame(reading: FrameReading) -> FrameReadingAck:
    try:
        score, risk = store.add_reading(reading)
    except KeyError:
        raise HTTPException(status_code=404, detail="Session not found. Start a new session.")
    return FrameReadingAck(accepted=True, overall_score=score, risk_level=risk)


@router.get("/{session_id}/stats", response_model=LiveStats)
def get_live_stats(session_id: str) -> LiveStats:
    session = store.get(session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found.")

    total = len(session.readings)
    correct = sum(1 for r in session.readings if r.is_correct)
    pct_correct = round((correct / total) * 100, 1) if total else 0.0
    pct_incorrect = round(100 - pct_correct, 1) if total else 0.0

    if session.sub_score_history:
        latest_sub = session.sub_score_history[-1]
    else:
        latest_sub = {"neck_score": 100, "back_score": 100, "shoulder_score": 100, "hip_score": 100, "knee_score": 100}

    score = overall_score(latest_sub)
    latest_reading = session.readings[-1] if session.readings else None

    return LiveStats(
        session_id=session_id,
        elapsed_seconds=round(time.time() - session.started_at, 1),
        frame_count=total,
        percent_correct=pct_correct,
        percent_incorrect=pct_incorrect,
        overall_score=score,
        neck_score=latest_sub.get("neck_score", 100),
        back_score=latest_sub.get("back_score", 100),
        shoulder_score=latest_sub.get("shoulder_score", 100),
        hip_score=latest_sub.get("hip_score", 100),
        knee_score=latest_sub.get("knee_score", 100),
        risk_level=risk_level(score),
        current_posture=latest_reading.posture_state if latest_reading else "unknown",
        current_issues=latest_reading.issues if latest_reading else [],
    )


@router.post("/{session_id}/end")
def end_session(session_id: str) -> dict:
    session = store.end(session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {"ended": True, "session_id": session_id}
