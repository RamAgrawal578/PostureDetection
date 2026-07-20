# PostureGuard — Human Posture Detection & Ergonomic Assessment System

A real-time, webcam-only posture assessment web app. No login, no signup, no
database, no video recording or storage — everything runs for the length of
the browser session and disappears when it closes.

## Architecture & a key design decision

| Layer | Tech |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS |
| Pose estimation | MediaPipe Pose, run **in the browser** via `@mediapipe/tasks-vision` (WASM/GPU) |
| Backend | Python + FastAPI |
| Session storage | In-memory only (a Python dict; nothing persists) |
| PDF report | ReportLab + Matplotlib (charts) |

**Why pose estimation runs client-side, not on the FastAPI server:** the
brief asks for 30 FPS+ with minimal latency. Streaming every webcam frame
over HTTP/WebSocket to a Python backend for MediaPipe processing, then
streaming results back, adds a network round trip per frame and simply
cannot hit that target reliably. Running MediaPipe Pose directly in the
browser (same model family, WASM build) keeps the entire real-time loop
local — this is also *stronger* on the "no video ever leaves the machine"
requirement than a server-processing design would have been.

The FastAPI backend still does real work: it receives the small numeric
joint-angle readings (not images) roughly once per second, runs the same
rule-based ergonomic engine server-side as the canonical scorer, aggregates
session statistics, and generates the PDF report with ReportLab.

Both the client (`frontend/src/lib/postureRules.ts`) and server
(`backend/app/services/posture_rules.py`) implement the identical rule
engine so the live on-screen feedback and the final PDF never disagree.

## Project structure

```
posture-system/
├── backend/
│   ├── app/
│   │   ├── main.py                  FastAPI app, CORS
│   │   ├── config.py                Env-based settings
│   │   ├── models/schemas.py        Pydantic request/response models
│   │   ├── routers/session.py       /api/session/* endpoints
│   │   ├── routers/report.py        /api/report/{id} PDF endpoint
│   │   └── services/
│   │       ├── posture_rules.py     Rule-based ergonomic scoring engine
│   │       ├── session_store.py     In-memory session store
│   │       └── pdf_generator.py     ReportLab PDF report builder
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── lib/
    │   │   ├── poseLandmarker.ts    MediaPipe Pose (browser) wrapper
    │   │   ├── angles.ts            Landmark → joint-angle geometry
    │   │   ├── postureRules.ts      Client-side rule engine (mirrors backend)
    │   │   └── api.ts               Backend API client
    │   ├── hooks/
    │   │   ├── usePostureDetection.ts  Camera + MediaPipe + skeleton drawing loop
    │   │   └── useSession.ts           Session lifecycle + stat aggregation
    │   ├── components/              Home, CameraView, Dashboard, ScoreGauge, ...
    │   └── App.tsx
    ├── package.json
    └── .env.example
```

## Running it locally

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

The API is now at `http://localhost:8000` (interactive docs at `/docs`).

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`, click **Start Camera**, and allow webcam
access. The pose model (~5–10 MB) downloads from Google's CDN on first use
and is cached by the browser after that — an internet connection is required
the first time the app runs.

### 3. Production build

```bash
cd frontend && npm run build      # outputs frontend/dist
cd backend && uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Serve `frontend/dist` with any static host (nginx, Vercel, etc.) and point
`VITE_API_BASE_URL` at wherever the FastAPI backend is deployed.

## How posture is classified

`frontend/src/lib/angles.ts` computes joint angles from the 33 MediaPipe
Pose landmarks each frame: neck angle (forward head posture), head tilt,
shoulder alignment/rounding, spine angle, hip alignment/symmetry, knee and
elbow angles. `postureRules.ts` (and its backend mirror) compares each angle
against ergonomic thresholds, producing a 0–100 sub-score per body region, a
weighted overall score, a correct/incorrect verdict, and a list of
human-readable issues (e.g. *"Forward head posture detected."*).

Posture **state** (standing / sitting / forward bend / hands raised /
squatting / side lean) is inferred from knee angle, wrist height, and torso
angle — this determines which thresholds apply (e.g. sitting allows a bit
more spine lean than standing before it's flagged).

All thresholds are plain constants at the top of `posture_rules.py` /
`postureRules.ts` — tune them there if your webcam angle or desk setup needs
different sensitivity.

## PDF report

Clicking **End Session** stops the camera and calls
`GET /api/report/{session_id}`, which builds a multi-page PDF: session
summary, a correctness pie chart and per-region bar chart, a body-part
analysis table (observation / likely ergonomic impact / suggestion per
region), and general ergonomic recommendations. Report language deliberately
avoids medical diagnosis claims (see `BODY_PART_ADVICE` in
`pdf_generator.py`) — it frames findings as posture observations, not
clinical conclusions.

## Known limitations (honest notes for the project report)

- Single-person tracking only (`numPoses: 1`); a crowded frame will track
  whichever person MediaPipe locks onto first.
- Angle thresholds are general ergonomic heuristics, not calibrated against
  a clinical dataset — treat sub-scores as directional, not diagnostic.
- The in-memory session store means a backend restart mid-session loses that
  session's data; this is intentional per the "no database" requirement, but
  worth stating explicitly if asked in a viva.
- MediaPipe's Pose Landmarker model is fetched from Google's CDN the first
  time the model loads; fully offline first-run isn't supported without
  vendoring the `.task` file yourself (drop it into `frontend/public/` and
  update `MODEL_URL` in `poseLandmarker.ts` to a local path if you need that).
