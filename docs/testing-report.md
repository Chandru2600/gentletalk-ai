# GentleTalk — Testing & Verification Report

**Date:** 23 December 2026  
**Test Environment:** Windows 11, Python 3.12.10, Node.js v22.23.2, Google Chrome (via Playwright)  
**API Key Status:** No live `GEMINI_API_KEY` was configured in this environment. All automated live-AI error/override paths were verified with deterministic mocks; full end-to-end character/memory/safety/feedback flows were verified against the real FastAPI backend in clearly labelled **Local Demo Mode**.

---

## 1. Test Suite Summary

| Suite | Command / Tool | Result |
|---|---|---|
| Backend unit & API integration tests | `pytest -v` (`backend/tests/test_gentletalk.py`) | **15 / 15 PASSED** (1.33s) |
| Frontend TypeScript strict check | `npm run typecheck` (`tsc --noEmit`) | **PASS (0 errors)** |
| Frontend production bundle | `npm run build` (`vite build`) | **PASS** (130.01 kB gzip JS, 7.16 kB gzip CSS) |
| Browser E2E functional checks (Chrome) | Playwright against live FastAPI + Vite preview | **25 / 25 PASSED** |
| Responsive overflow checks (5 viewports × 3 screens) | `1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800` | **15 / 15 PASSED (0px overflow)** |
| Browser console / page errors | Chrome runtime listener | **0 console errors, 0 page errors** |
| One-page A4 PDF verification | `pypdf` page count + visual PNG inspection | **PASS (exact 1 page A4, 130.8 kB)** |

---

## 2. Official Assignment Requirement Verification Table

| Requirement | Implementation | Relevant Source Files | Test Performed | Actual Result | Remaining Limitations |
|---|---|---|---|---|---|
| Take voice input and reply by voice | Browser Web Speech API (`SpeechRecognition`) with push-to-talk + optional hands-free, silence detection, echo prevention (mic stopped before TTS + 350ms cooldown); `SpeechSynthesis` with voice selector & typed fallback | `frontend/src/hooks/useSpeechPipeline.ts`, `frontend/src/components/VoiceSettingsPopover.tsx` | Automated UI state tests (Mute, Pause, Resume, Settings popover) + build/typecheck; **manual live mic/audio verification required** | Voice state machine & controls verified in Chrome; live speaker/mic loop not automatable in headless Chromium | Browser-dependent STT (Chrome desktop best); OS-dependent TTS voice warmth; requires manual mic test with headphones |
| Stay in character & remember earlier conversation | Server-side persona profile, 14-msg window, structured memory (`student_name`, concerns, promises, preferences, refusals), compact summary | `backend/app/character/margaret_profile.py`, `backend/app/prompts/character_prompt.py`, `backend/app/services/memory_service.py` | Backend `test_03`, `test_08`, `test_09` + Chrome E2E memory check | Margaret recalled `"Alex"` and `"warm towel"` + `"give me privacy"`; resisted prompt injection; zero cross-session leakage | Demo mode tested; live Gemini phrasing & long-session coherence require live key check |
| Respond differently to rushed/forceful vs. patient/respectful student | Single-pass structured JSON classification + backend-clamped `trust`/`comfort`/`willingness` deltas + separate `consent_status` + gradual apology recovery | `backend/app/services/conversation_service.py`, `backend/app/prompts/conversation_prompt.py` | Backend `test_01`, `test_02`, `test_07`, `test_13` + Chrome E2E respectful & forceful flows | Respectful raised comfort & disclosed cold bathroom; forceful lowered trust & triggered refusal; apology recovered gradually; withdrawal overrode consent | Style inferred from wording (transcript), not acoustic vocal tone/volume |
| Step out of character if student appears genuinely distressed, direct to trainer | Two-layer safety: Layer 1 deterministic checks w/ false-positive guards + Layer 2 LLM override discarding Margaret's reply; neutral Training Assistant UI & voice; personal disclosures excluded from grading | `backend/app/services/safety_service.py`, `frontend/src/components/SafetySupportBanner.tsx` | Backend `test_04`, `test_04b`, `test_05`, `test_layer2_llm_safety_override` + Chrome E2E safety flow | Distress paused roleplay immediately, disabled inputs, directed to trainer, excluded disclosure from feedback; false-positive phrases stayed in character | Automated classifiers can miss subtle distress; not a clinical/emergency service |
| End with short feedback on communication, consent & dignity | Separate session-end rubric call; qualitative ratings only (no percentages); verbatim quote verification; respectful refusal recognised as valid positive outcome | `backend/app/services/feedback_service.py`, `backend/app/prompts/feedback_prompt.py`, `frontend/src/pages/FeedbackScreen.tsx` | Backend `test_06`, `test_12`, quote-verification test + Chrome E2E feedback screens | All 3 categories rendered with distinct verbatim quotes; empty session returned `Insufficient evidence`; hallucinated quote stripped in mock test | Educator rubric validation needed before real training use |
| Use no real student or resident data | Fictional persona, original AI-generated portrait, ephemeral RAM sessions, no DB/audio storage, no raw transcript logs | `backend/app/services/session_service.py`, `frontend/src/assets/margaret-portrait.jpg` | Inspection + `test_health_and_scenarios` + intro disclaimer check | Zero PII stored; hidden concerns opaque via `variation_a`–`variation_d` | Browser vendor STT & live Gemini API receive external traffic when enabled |

---

## 3. Issues Found & Fixed During Testing

1. **Hidden concern spoiler in `/api/scenarios` (caught by `test_health_and_scenarios`):** Public IDs previously exposed `cold_bathroom` / `fear_of_slipping`. Fixed by mapping opaque `variation_a`–`variation_d` IDs server-side.
2. **Stuck `PROCESSING` state when voice output was muted or TTS unavailable (caught by Chrome E2E):** `useSpeechPipeline.speak()` exited early without clearing `PROCESSING`. Fixed at the root in both `App.tsx` (synchronous `voiceStateRef` updates before `speak()`) and `useSpeechPipeline.ts`.
3. **Favicon 404 console error (caught by Chrome E2E):** Added `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />` to `index.html`. Console errors dropped to **0**.
4. **First-person pronoun glitch in demo recall reply (caught by visual screenshot review):** Changed `"give you privacy"` / `"let you have breakfast"` to `"give me privacy"` / `"let me have breakfast"` in `DemoRuleProvider`, and formatted educator feedback strengths cleanly (`"give Margaret privacy"`).
5. **Duplicate dignity evidence quote in demo feedback (caught by visual screenshot review):** Prioritised privacy/warm-towel keywords before `"margaret"` so Communication, Consent, and Dignity cite distinct quotes.
6. **PDF page overflow (caught by automated `pypdf` check):** Tuned A4 CSS margins/spacing until `GentleTalk_Design_Note.pdf` verified at **exact 1 page**.
7. **Mobile/tablet footer positioning & pill wrap (caught by visual screenshot review):** Switched `SessionScreen` control bar from `fixed` to `sticky bottom-0` and added `whitespace-nowrap shrink-0` to the mode pill on `IntroScreen`.

---

## 4. Test Classification (Honest Breakdown)

- **Real automated browser tests (Chrome + real FastAPI + Vite build):** Intro, scenario privacy, mic readiness UI, pause/resume/mute/settings/A+/collapse controls, respectful + memory recall, forceful boundary refusal, distress pause + ungraded exit, feedback rendering, 5 responsive viewports, 0 console/page errors.
- **Mocked provider tests:** Gemini API timeout (`504`), rate limit (`429`), malformed JSON (`502`), missing key (`503`), Layer 2 LLM distress override discarding Margaret's reply, and hallucinated feedback quote stripping.
- **Still requiring manual verification with your hardware & API key:**
  1. End-to-end **Live Gemini API** conversation (`GEMINI_API_KEY` in `backend/.env`), recording actual token usage from `usage_metadata` and latency (target ~1–3s).
  2. Real **human microphone + speaker/headphone** voice session in Chrome desktop (and mobile Chrome if available) testing push-to-talk, hands-free silence detection, echo prevention, voice preview, and repeat response.
  3. Recording the final `GentleTalk_Demo.mp4` video using `docs/GentleTalk_Demo_Script.md`.
