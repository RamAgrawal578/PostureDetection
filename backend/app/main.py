from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import CORS_ORIGINS
from app.routers import session, report

app = FastAPI(
    title="PostureGuard API",
    description="Rule-based ergonomic posture assessment backend. No database, no auth, no stored video.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(session.router)
app.include_router(report.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
