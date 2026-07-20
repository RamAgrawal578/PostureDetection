from __future__ import annotations

import io

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.services.session_store import store
from app.services.pdf_generator import build_report_pdf

router = APIRouter(prefix="/api/report", tags=["report"])


@router.get("/{session_id}")
def get_report(session_id: str):
    session = store.get(session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    if session.ended_at is None:
        # Allow generating a report even if the client forgot to call /end
        store.end(session_id)

    pdf_bytes = build_report_pdf(session)
    filename = f"posture-report-{session_id}.pdf"
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
