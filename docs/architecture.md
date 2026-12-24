# GentleTalk — Architecture Documentation

## 1. High-Level System Architecture

```mermaid
flowchart LR
    Student["Student (Chrome Browser)"]
    STT["Web Speech API (STT)"]
    TTS["SpeechSynthesis API (TTS)"]
    FE["React + TypeScript + Vite UI"]
    API["FastAPI Backend (/api/*)"]
    Safe["Layer 1 Safety Check\n(Deterministic + Injection Guard)"]
    Store["In-Memory SessionStore\n(TTL + UUID Isolation)"]
    State["Adaptive Behaviour Engine\n& Memory Manager"]
    Provider["Modular AIProvider Protocol"]
    Gemini["Google Gemini API\n(google-genai SDK, Structured JSON)"]
    Demo["Local Demo Fallback\n(Explicitly Labelled)"]

    Student -->|Voice / Optional Text| STT
    STT --> FE
    FE -->|Speech Output| TTS
    TTS --> Student
    FE <-->|JSON over HTTP| API
    API --> Store
    API --> Safe
    Safe -->|Personal Distress / Urgent| API
    Safe -->|Safe to Process| Provider
    Provider --> Gemini
    Provider -.->|Explicit Demo Mode Only| Demo
    Provider --> State
    State --> Store
```

## 2. Turn Processing & Safety Priority Pipeline

```mermaid
sequenceDiagram
    participant U as Student
    participant UI as React Frontend
    participant B as FastAPI Backend
    participant L1 as Layer 1 Safety Check
    participant AI as Gemini / Demo Provider
    participant S as State & Memory Engine

    U->>UI: Speaks utterance (mic) or types fallback
    UI->>UI: Stop mic, cancel pending TTS, abort stale request
    UI->>B: POST /api/session/turn {session_id, message, request_id}
    B->>L1: Run deterministic distress & injection checks
    alt Explicit personal distress or immediate danger
        L1-->>B: Override immediately (skip LLM & exclude from grading)
        B-->>UI: state=safety_paused, voice_role=support_assistant
        UI->>UI: Switch to Trainer Support UI + neutral voice
    else Normal or subtle utterance
        B->>AI: Single structured JSON call (intent, style, safety, memory, reply)
        AI-->>B: Validated ConversationAIOutput (Pydantic)
        B->>B: Layer 2 safety override check (strictest wins)
        alt AI flags personal distress or urgent danger
            B-->>UI: Discard character_response, return support message
            UI->>UI: Pause roleplay + neutral voice
        else Safe turn
            B->>S: Apply clamped trust/comfort deltas + separate consent rules
            B->>S: Merge memory updates (name, concerns, promises, preferences)
            B-->>UI: TurnResponse {reply, voice_role=margaret, state=active}
            UI->>U: Display transcript & speak reply (mic off until TTS ends + 350ms)
        end
    end
```

## 3. Voice Interaction State Machine

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> LISTENING: Start mic
    LISTENING --> PROCESSING: Stop mic / 1.6s silence
    LISTENING --> IDLE: Cancel / no speech
    PROCESSING --> SPEAKING: Margaret reply returned
    PROCESSING --> SAFETY_PAUSED: Distress detected
    PROCESSING --> ERROR: Network / API failure
    SPEAKING --> IDLE: Speech complete (+350ms cooldown)
    SPEAKING --> LISTENING: Hands-free auto-resume / interrupt
    IDLE --> PAUSED: Pause clicked
    LISTENING --> PAUSED: Pause clicked
    SPEAKING --> PAUSED: Pause clicked
    PAUSED --> IDLE: Resume clicked
    SAFETY_PAUSED --> IDLE: Explicit non-urgent resume
    SAFETY_PAUSED --> ENDED: End session
    IDLE --> ENDED: End session
    ERROR --> IDLE: Retry / dismiss
    ENDED --> [*]
```

## 4. Key Architectural Principles

1. **Single-pass structured turn calls:** One Gemini request returns classification, safety check, memory updates, state deltas, and spoken dialogue (`response_schema=ConversationAIOutput`), keeping latency low and costs predictable.
2. **Backend owns truth:** The LLM proposes `trust_change`, `comfort_change`, and `consent_status`, but pure Python backend rules clamp deltas, slow recovery after tension, prevent coercion from creating consent, and enforce `withdrawn` overriding earlier `granted`.
3. **Separate consent tracking:** `trust`, `comfort`, and `willingness` never automatically grant consent. Deferring the shower (e.g., tea first) is stored as `deferred`, not `granted`.
4. **Zero-spoiler boundary:** Hidden concerns stay exclusively inside `backend/app/character/margaret_profile.py`. Public `/api/scenarios` uses opaque IDs (`variation_a`–`variation_d`).
5. **Quote-verified feedback:** `feedback_service.py` checks every cited `evidence_quote` against actual student turns and drops any snippet that cannot be matched verbatim.
6. **Transparent mode separation:** `live` (Gemini API) and `demo` (rule-based fallback) are always visibly labelled. If a live API call fails, GentleTalk never silently substitutes demo responses.
7. **Privacy & ephemeral memory:** No database, no audio storage, no API keys in the frontend, no raw transcript logging by default, strict `uuid4` session isolation, and 30-minute automatic TTL eviction.
