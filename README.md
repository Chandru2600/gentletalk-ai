<p align="left">
  <img src="docs/gentletalk-logo.svg" alt="GentleTalk Logo" width="190" />
</p>

# GentleTalk — Practice conversations that matter

Voice-first aged-care communication training simulation where students speak with **Margaret**, a fictional 82-year-old resident with mild memory loss who is reluctant to have a shower.

Built as a focused, responsible-AI internship prototype for **Gemini Education** (December 2026). Uses **zero real student or resident data**.

> **Live Demo URL:** *Pending deployment (run locally in ~2 minutes using the setup steps below; deployment templates included for Vercel + Render).*

---

## Problem Statement

New healthcare and aged-care trainees often learn empathy, consent, and dementia communication primarily from slides before encountering hesitant residents in real care settings. **GentleTalk** provides a calm, repeatable, voice-first environment where students can practise listening, responding patiently, handling refusal respectfully, and receiving immediate evidence-based reflection without putting real residents at risk.

## Application Screenshots

| Introduction | Live Voice Simulation | Session Feedback | Safety Pause |
|---|---|---|---|
| ![Intro](docs/screenshots/intro-desktop.png) | ![Session](docs/screenshots/session-desktop.png) | ![Feedback](docs/screenshots/feedback-desktop.png) | ![Safety](docs/screenshots/safety-paused-desktop.png) |

---

## Core Features

- **Voice-first interaction:** Browser Web Speech API (`SpeechRecognition`) input with push-to-talk default, optional hands-free mode, silence detection, echo prevention, and `SpeechSynthesis` voice output (plus an accessible typed fallback).
- **Consistent character & mild memory loss:** Margaret responds concisely (1–3 spoken sentences) in natural, dignified language across four reproducible, spoiler-free shower-reluctance variations.
- **Session-scoped contextual memory:** Remembers the student's fictional name, disclosed concerns, promises made (e.g., *warm towel*, *tea first*), stated preferences, and prior refusals without cross-session leakage.
- **Adaptive behaviour with separate consent tracking:** Trust, comfort, and willingness evolve gradually based on communication quality. Rushing or coercion triggers clear boundaries; apologies recover trust slowly; **consent is tracked separately** so high trust never auto-grants consent and withdrawal always overrides earlier agreement.
- **Two-layer student distress safety:** High-confidence deterministic checks + LLM classification pause roleplay immediately when genuine student distress is detected, switch to a neutral Training Assistant voice, direct the student to a trainer (without falsely claiming automatic notification), and exclude personal disclosures from grading. False-positive guards prevent questions about Margaret from triggering pauses.
- **Evidence-grounded feedback:** Separate session-end evaluation on **Communication**, **Consent**, and **Dignity** using qualitative ratings (no arbitrary percentages), server-verified verbatim quotes, one strength, one improvement area, and one suggested alternative phrase. Respecting an informed refusal is explicitly treated as a valid positive outcome.
- **Transparent modes:** **Live AI Mode** (Google Gemini API) and **Local Demo Mode** (rule-based fallback) are always visibly labelled — the app never silently substitutes mocked replies for live AI.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Framer Motion |
| Backend | Python 3.12, FastAPI, Pydantic v2, pydantic-settings, Uvicorn |
| AI Provider | Google Gemini API via official `google-genai` SDK (`gemini-3.5-flash-lite` default, configurable) behind a modular `AIProvider` protocol |
| Voice Input / Output | Browser Web Speech API (`SpeechRecognition`) + `SpeechSynthesis` API (Chrome desktop recommended; optional typed fallback) |
| Storage | Ephemeral in-memory `SessionStore` with `uuid4` isolation and 30-minute idle TTL eviction (no DB, no audio storage) |
| Testing | pytest, pytest-asyncio, FastAPI TestClient, Playwright (real Chrome) |

---

## Architecture

```mermaid
flowchart LR
    Student["Student (Chrome)"]
    STT["Web Speech API"]
    TTS["SpeechSynthesis API"]
    FE["React + TS UI"]
    API["FastAPI Backend"]
    L1["Layer 1 Safety &\nInjection Guard"]
    Store["In-Memory SessionStore\n(TTL + UUID Isolation)"]
    State["Adaptive Behaviour &\nMemory Engine"]
    Gemini["Google Gemini API\n(Structured JSON)"]
    Demo["Local Demo Fallback\n(Explicitly Labelled)"]

    Student -->|Voice / Text| STT --> FE
    FE --> TTS --> Student
    FE <-->|JSON HTTP| API
    API --> Store
    API --> L1
    L1 -->|Safe| Gemini
    L1 -.->|Demo Mode| Demo
    Gemini --> State --> Store
    Demo --> State
```

See [docs/architecture.md](docs/architecture.md) for the full sequence diagram and voice state machine.

---

## How Key Systems Work

- **Voice Pipeline:** Strict state machine (`IDLE`, `LISTENING`, `PROCESSING`, `SPEAKING`, `PAUSED`, `SAFETY_PAUSED`, `ENDED`, `ERROR`). Recognition stops before TTS starts and waits 350 ms after playback finishes so Margaret never hears herself. Duplicate transcripts and stale out-of-order responses are dropped.
- **Conversation Memory:** Combines a 14-message recent window, structured facts (`student_name`, `disclosed_concerns`, `student_promises`, `preferences`, `prior_refusals`), and a compact summary rolling up older turns.
- **Adaptive Behaviour:** Single-pass structured JSON (`ConversationAIOutput`) classifies intent, communication style, safety, memory updates, and Margaret's spoken reply. Backend Python clamps deltas (`-2` to `+2`, max `+1` during recovery), rejects prompt-injection state manipulation, and validates `consent_status` separately (`undecided`, `deferred`, `conditional`, `granted`, `withdrawn`, `declined`).
- **Safety Approach:** Layer 1 handles explicit self-harm/immediate danger and personal distress phrases instantaneously (0 LLM tokens), with false-positive guards for questions directed at Margaret. Layer 2 checks AI classification and discards Margaret's reply before speaking whenever distress is flagged.
- **Feedback Approach:** `feedback_service.py` checks every cited `evidence_quote` against actual student turns and removes any snippet that cannot be matched verbatim. Empty/short sessions return `Insufficient evidence`; safety-paused sessions return a non-graded supportive reflection.

---

## Quick Start (Windows PowerShell)

### 1. Prerequisites
- Python 3.11+
- Node.js 18+ and npm
- Google Chrome desktop (recommended for Web Speech API)

### 2. Setup
```powershell
git clone https://github.com/Chandru2600/gentletalk-ai.git
cd gentletalk-ai
.\setup.ps1
```

### 3. Configure Live Gemini API Key (Optional)
Open `backend\.env` (created automatically from `backend\.env.example`) and add your key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```
Leave `GEMINI_API_KEY` empty to run **Local Demo Mode** (clearly labelled rule-based fallback). Never commit `.env` or put API keys in frontend code.

### 4. Run Locally
```powershell
.\start.ps1
```
- Frontend: `http://localhost:5173`
- Backend health check: `http://127.0.0.1:8000/api/health`

### Manual Start (macOS / Linux / Alternative)
```bash
# Terminal 1 — Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | *(empty)* | Google Gemini API key. Empty runs Local Demo Mode. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Active Gemini model ID (also supports `gemini-3.1-flash-lite`). |
| `AI_TIMEOUT_SECONDS` | `15` | Timeout for Gemini API calls. |
| `ALLOW_DEMO_MODE` | `true` | Enables explicitly labelled Local Demo fallback. |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins. |
| `SESSION_TTL_MINUTES` | `30` | Idle session expiry window. |
| `RATE_LIMIT_PER_MINUTE` | `45` | Sliding-window request limit per IP. |

### Frontend (`frontend/.env`, optional)
| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | *(empty — uses Vite proxy)* | Deployed backend URL for production static hosting. |

---

## Running Tests

```powershell
# Backend unit + API integration suite (15 tests)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend typecheck + production build
cd ..\frontend
npm run typecheck
npm run build
```

See [docs/testing-report.md](docs/testing-report.md) for the complete verification matrix across all 14 assignment scenarios and 5 responsive viewports, clearly separating automated, mocked, and manual checks.

---

## Deployment

- **Backend (Render / Railway / Fly.io):** `render.yaml` and `backend/Procfile` are included. Set `GEMINI_API_KEY` and `CORS_ORIGINS=https://your-frontend-domain` in platform environment variables.
- **Frontend (Vercel / Netlify):** `frontend/vercel.json` is included. Set root directory to `frontend`, build command `npm run build`, output `dist`, and `VITE_API_BASE_URL=https://your-backend-url`.

---

## Estimated Cost per Session

Verified 23 December 2026 against https://ai.google.dev/gemini-api/docs/pricing (Standard Paid tier; FX assumption 1 USD ≈ ₹92.70 INR):

- **Reference session:** 5 minutes, 14 student turns (single structured request/turn) + 1 feedback call = **15 requests** (~22,660 input / ~2,100 output tokens).
- **`gemini-3.5-flash-lite` (default):** **$0.0120 / session (~₹1.12 INR)** AI-only ($1.20 for 100 sessions; $12.05 for 1,000 sessions).
- **`gemini-3.1-flash-lite` (budget option):** **$0.0088 / session (~₹0.82 INR)** AI-only.
- **Browser STT/TTS:** **$0.00** variable API cost.
- **Optional entry hosting allocation (~$7/mo @ 1,000 sessions/mo):** ~$0.0070/session.

Full formula and sensitivity breakdown: [docs/cost-calculation.md](docs/cost-calculation.md).

---

## Privacy, Limitations & Future Improvements

- **Privacy:** Fictional scenario only; no permanent transcript or audio recording storage; no raw transcripts logged by default. Note that Chrome Web Speech API may route audio through Google's browser speech service, and Live AI Mode sends text transcripts to the Google Gemini API.
- **Known limitations:** Browser-dependent STT, variable OS voice quality, accent/noise transcription errors, text-only style inference (no raw vocal prosody yet), imperfect distress classification, ephemeral memory, and no clinical educator validation yet.
- **Future improvements:** Streaming neural STT/TTS or Gemini Live audio for true prosody detection, expanded aged-care vignettes, trainer-reviewed rubrics, multilingual/accent testing, red-teaming safety boundaries, and privacy-safe LMS pilot integration.

---

## Documentation Index

- [One-Page Design Note (PDF)](docs/GentleTalk_Design_Note.pdf) · [Markdown](docs/GentleTalk_Design_Note.md)
- [3-Minute Demo Video Script](docs/GentleTalk_Demo_Script.md)
- [Architecture Documentation](docs/architecture.md)
- [Testing & Verification Report](docs/testing-report.md)
- [Cost Calculation Breakdown](docs/cost-calculation.md)
- [Interview Preparation Guide](docs/interview-prep.md)

---

## AI-Assisted Development Disclosure

AI coding assistants were used during development for scaffolding, prompt iteration, test generation, visual asset creation (Margaret's fictional portrait illustration), and documentation editing. All requirements, safety boundaries, pricing references, code paths, and automated tests were reviewed and verified.

## Author

**Chandrashekhar M. Loni**  
B.E. Artificial Intelligence and Machine Learning  
SDM College of Engineering and Technology, Dharwad  
- Portfolio: https://cmloni.is-a.dev/  
- LinkedIn: https://www.linkedin.com/in/cmloni
