"""
Pure in-memory session store.

Per the project spec there is no database, no login, and nothing persists
after the session ends / the server restarts. A plain process-lifetime dict
is the correct tool here, not sqlite/Redis/etc.
"""

from __future__ import annotations

import time
import uuid
from collections import Counter
from dataclasses import dataclass, field

from app.models.schemas import FrameReading
from app.services.posture_rules import classify_and_score, overall_score, risk_level


@dataclass
class SessionData:
    session_id: str
    started_at: float = field(default_factory=time.time)
    ended_at: float | None = None
    readings: list[FrameReading] = field(default_factory=list)
    sub_score_history: list[dict[str, float]] = field(default_factory=list)
    issue_counter: Counter = field(default_factory=Counter)
    posture_counter: Counter = field(default_factory=Counter)
    max_forward_lean: float = 0.0
    incorrect_streak_start: float | None = None
    longest_incorrect_streak: float = 0.0
    neck_angle_sum: float = 0.0
    spine_angle_sum: float = 0.0


class SessionStore:
    def __init__(self) -> None:
        self._sessions: dict[str, SessionData] = {}

    def create(self) -> SessionData:
        sid = uuid.uuid4().hex[:12]
        session = SessionData(session_id=sid)
        self._sessions[sid] = session
        return session

    def get(self, session_id: str) -> SessionData | None:
        return self._sessions.get(session_id)

    def add_reading(self, reading: FrameReading) -> tuple[float, str]:
        session = self._sessions.get(reading.session_id)
        if session is None:
            raise KeyError("Unknown session_id")

        is_correct, issues, sub_scores = classify_and_score(reading.angles, reading.posture_state)
        score = overall_score(sub_scores)

        session.readings.append(reading)
        session.sub_score_history.append(sub_scores)
        session.posture_counter[reading.posture_state] += 1
        session.neck_angle_sum += abs(reading.angles.neck_angle)
        session.spine_angle_sum += abs(reading.angles.spine_angle)
        session.max_forward_lean = max(session.max_forward_lean, abs(reading.angles.back_inclination))

        now = reading.timestamp
        if not is_correct:
            for issue in issues:
                session.issue_counter[issue] += 1
            if session.incorrect_streak_start is None:
                session.incorrect_streak_start = now
            else:
                streak = now - session.incorrect_streak_start
                session.longest_incorrect_streak = max(session.longest_incorrect_streak, streak)
        else:
            session.incorrect_streak_start = None

        return score, risk_level(score)

    def end(self, session_id: str) -> SessionData | None:
        session = self._sessions.get(session_id)
        if session:
            session.ended_at = time.time()
        return session

    def delete(self, session_id: str) -> None:
        self._sessions.pop(session_id, None)


store = SessionStore()
