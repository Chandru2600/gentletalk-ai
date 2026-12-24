# GentleTalk — Technical Interview Preparation Guide

A concise, plain-English walkthrough so you can explain every design decision clearly during your Gemini Education internship interview.

---

## 1. How the Application Works (30-Second Pitch)

GentleTalk is a voice-first training simulation where an aged-care student speaks with **Margaret**, a fictional 82-year-old resident with mild memory loss who is reluctant to shower.
1. The **React + TypeScript** frontend captures voice using the browser Web Speech API (with a typed fallback) and speaks Margaret's replies using SpeechSynthesis.
2. Each utterance goes to a **FastAPI** backend with an isolated in-memory session ID.
3. The backend runs a **deterministic Layer 1 safety check** first, then sends a **single structured JSON request** to the **Google Gemini API** (`gemini-3.5-flash-lite`, configurable).
4. Pure Python logic validates the AI's proposed trust/comfort/consent changes, updates session memory, and applies a **Layer 2 safety override** before any dialogue is returned or spoken.
5. When the session ends, a separate educator prompt evaluates **Communication**, **Consent**, and **Dignity** using verified exact quotes from the transcript.

## 2. Why This Architecture?

- **Thin FastAPI proxy** keeps `GEMINI_API_KEY` off the browser and enforces rate limits, input validation, safety overrides, and state rules server-side.
- **Browser Web Speech / SpeechSynthesis** keeps prototype cost at $0 for voice and runs in Chrome without complex audio server streaming, while the modular backend makes upgrading to cloud STT/TTS or Gemini Live straightforward later.
- **No database or login** avoids storing sensitive student conversations or audio — pure MVP discipline aligned with "use no real student or resident data."
- **Single combined structured turn call** cuts latency and token cost roughly in half vs. chaining separate classification, safety, memory, and reply LLM calls.

## 3. How Memory Works

Each session gets a random `uuid4` ID stored inside a thread-safe in-memory `SessionStore` with 30-minute idle TTL eviction.
We combine three layers:
1. **Recent conversation window** (last 14 messages).
2. **Structured session memory** (`student_name`, `disclosed_concerns`, `student_promises`, `preferences`, `prior_refusals`).
3. **Compact summary** rolling up older turns if a conversation runs past 14 messages.

That lets Margaret remember *"Alex"* and *"warm towel"* reliably without leaking memory across sessions or growing prompts infinitely.

## 4. How Margaret Adapts (and How Consent Stays Separate)

The LLM interprets meaning/tone, and **backend Python rules** apply guarded state transitions:
- `trust`, `comfort`, and `willingness` move gradually (`-2` to `+2`, capped at `+1` during recovery after earlier forceful turns).
- **`consent_status` is tracked separately** (`undecided`, `deferred`, `conditional`, `granted`, `withdrawn`, `declined`). High trust never auto-grants consent!
- Coercion or rushing can **never** increase trust or create consent.
- If Margaret agreed earlier and then feels rushed or uncomfortable, `consent_status` immediately switches to **`withdrawn`**.
- Respecting an informed refusal or postponement (`deferred`) is explicitly treated as a **valid positive outcome** in feedback.

## 5. How Student Distress Safety Works

Two independent layers ensure safety overrides Margaret every time:
- **Layer 1 (deterministic Python):** Instant zero-LLM check for explicit self-harm/immediate danger and personal distress phrases (*"panic attack"*, *"overwhelmed"*, *"feel like crying"*), paired with false-positive guards so questions about Margaret (*"Are you feeling anxious?"*) or task frustration (*"making my job difficult"*) do **not** falsely pause the chat.
- **Layer 2 (context-aware LLM):** Catches subtler distress wording inside the structured output. Backend merges both signals — strictest action wins, Margaret's dialogue is **discarded and never spoken**.
- **UX shift:** Roleplay stops, mic stops, voice switches to a neutral Training Assistant voice, no trainer is falsely claimed to be contacted, and personal distress messages are **excluded from grading**.

## 6. How Communication Is Evaluated

At session end (`POST /api/session/end`), a separate educator prompt reviews only the roleplay transcript and outputs qualitative ratings (`Demonstrated well`, `Developing`, `Needs attention`, `Insufficient evidence`) — never arbitrary percentages — across **Communication**, **Consent**, and **Dignity**.
- **Anti-hallucination check:** `quote_exists_in_student_turns()` verifies every cited quote appears verbatim in student messages and strips anything fabricated.
- Empty/short sessions return `Insufficient evidence`. Safety-paused sessions return a gentle non-graded support reflection.

## 7. How API Cost Was Reduced

- One structured call per turn instead of multi-step LLM chains.
- Low-cost `gemini-3.5-flash-lite` (with `gemini-3.1-flash-lite` supported via one `.env` variable).
- Bounded recent history window (14 msgs) + compact summary.
- `thinking_budget=0` when supported to prevent hidden reasoning token spend.
- Browser-native STT/TTS ($0 variable cost).
- Layer 1 safety bypass handles explicit distress with 0 tokens.
- Result: **~$0.012 USD (~₹1.12 INR)** variable AI cost per 5-minute / 14-turn session on Standard paid pricing.

## 8. Likely Interview Questions & Crisp Answers

**Q: Why not use always-on open microphone?**  
A: In browsers, speaker output can bleed into the mic and cause Margaret to reply to herself. GentleTalk defaults to push-to-talk, always stops recognition before TTS starts, waits 350ms after TTS ends, and offers optional hands-free mode.

**Q: What if the AI hallucinates or ignores safety instructions?**  
A: Prompting alone isn't enough. Pydantic validates output structure, backend code clamps state deltas and blocks coercion/prompt-injection state changes, Layer 1 safety runs deterministically before the LLM, and Layer 2 discards Margaret's reply whenever distress is flagged.

**Q: Can your prototype detect an angry tone of voice if the words are polite?**  
A: Honest answer: **no** — not yet. Because Web Speech API sends transcripts only, tone is inferred from phrasing and word choice. Real vocal prosody analysis (e.g., native speech-to-speech or acoustic features) is one of our top next steps.

**Q: What happens if Gemini returns a 429 or times out?**  
A: Typed error mapping returns structured status codes (`504`, `429`, `502`, `503`). The UI never silently pretends mocked text is live AI — it shows a retry button and an explicit user choice to switch to clearly labelled Local Demo Mode.

**Q: What would you improve with more time?**  
A: Real-time audio-native speech-to-speech for natural pauses and vocal prosody, neural aged-care voice quality, co-design and rubric validation with aged-care/dementia educators, multilingual/accent testing, red-teaming safety boundaries, and LMS integration with formal privacy governance.
