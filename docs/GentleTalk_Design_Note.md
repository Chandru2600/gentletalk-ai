# GentleTalk – AI-Powered Communication Training

**Developed by:** Chandrashekhar M. Loni  
B.E. Artificial Intelligence and Machine Learning · SDM College of Engineering and Technology, Dharwad  
**Submission:** Gemini Education Internship Assignment (December 2026) · **Data:** 100% fictional — no real student or resident data  
**Portfolio:** https://cmloni.is-a.dev/ · **LinkedIn:** https://www.linkedin.com/in/cmloni

---

## 1. Design Choices

- **Voice-first interaction:** Healthcare communication happens aloud, under pacing pressure. GentleTalk centres a calm voice stage (push-to-talk default, optional hands-free mode, silence detection, echo prevention stopping the mic before TTS + 350 ms cooldown) with a typed fallback for accessibility and unsupported browsers.
- **Focused stack:** React + TypeScript + Vite + Tailwind CSS delivers a responsive, accessible UI without heavy overhead; FastAPI + Pydantic v2 keeps `GEMINI_API_KEY` server-side, validates structured outputs, and applies rate limits. No database or login is used — ephemeral `uuid4` sessions live in memory with 30-minute idle TTL eviction.
- **Character consistency & contextual memory:** Margaret's persona and four opaque shower-reluctance variations live in backend configuration (`margaret_profile.py`) so hidden concerns are never spoiled. Each turn combines a recent 14-message window, structured memory (`student_name`, disclosed concerns, promises, preferences, prior refusals), and a compact summary for longer chats.
- **Adaptive behaviour & separate consent:** One structured Gemini request (`response_schema=ConversationAIOutput`, default `gemini-3.5-flash-lite`) classifies intent, style, safety, memory updates, and Margaret's reply. Backend rules clamp `trust`/`comfort` deltas (`−2` to `+2`, capped at `+1` during recovery), block coercion and prompt injection, and track `consent_status` separately (`withdrawn` always overrides earlier `granted`).
- **Two-layer safety overrides:** Deterministic Layer 1 checks handle explicit personal distress and immediate danger immediately (0 LLM tokens) with false-positive guards for questions about Margaret. Layer 2 validates AI classification and discards Margaret's dialogue before speaking if distress is flagged. The UI switches to a calm neutral Training Assistant voice/panel directing the student to a trainer (without claiming automatic notification) and excludes personal disclosures from grading.
- **Evidence-grounded feedback:** A separate session-end call evaluates **Communication**, **Consent**, and **Dignity** using qualitative ratings (no arbitrary percentages), verifies quoted evidence verbatim against student turns, and recognises respecting an informed refusal as a valid positive outcome. Live AI and Local Demo fallback modes are always clearly labelled.

## 2. Limitations

- **Browser-dependent speech recognition:** Web Speech API (`SpeechRecognition`) works most reliably on desktop Chrome; other browsers require the typed fallback, and vendor speech services may process audio externally.
- **Device-variable voice quality & accent errors:** `SpeechSynthesis` naturalness varies by OS/browser, and STT can mis-transcribe accents, soft speech, or background noise.
- **Text-inferred communication style:** Because STT produces transcripts only, tone, volume, and hesitation are inferred from *wording*, not raw vocal prosody or acoustic pitch.
- **AI ambiguity & imperfect safety detection:** Both deterministic rules and LLM classifiers can miss subtle distress or misinterpret nuanced phrasing; ambiguous cases use a gentle check-in rather than assuming crisis.
- **Temporary memory & simulation scope:** Memory resets when sessions expire or end. This prototype is **not** a clinical tool, emergency monitor, or substitute for aged-care educator validation before real student training.

## 3. Cost per Session (Verified 23 December 2026)

Source: https://ai.google.dev/gemini-api/docs/pricing (Standard Paid tier; free tier excluded from production assumptions due to rate limits and data terms). FX assumption: 1 USD ≈ ₹92.70 INR. *Estimates below are reproducible token calculations; live `usage_metadata` tracking is built in to replace them once a live key is run.*

- **Reference 5-minute session:** 14 student turns (1 combined structured call/turn) + 1 feedback call = **15 Gemini requests**.
- **Estimated tokens:** ~22,660 input tokens (~1,540/turn avg + 1,100 feedback) and ~2,100 output tokens (~130/turn + 280 feedback, `thinking_budget=0` when supported).
- **Formula:** `Total = (in_tokens / 1M × in_rate) + (out_tokens / 1M × out_rate) + voice_cost + hosting_alloc`

| Configuration | Input / Output (per 1M) | AI Cost / Session | 100 Sessions | 1,000 Sessions |
|---|---:|---:|---:|---:|
| **`gemini-3.5-flash-lite` (default)** | $0.30 / $2.50 | **$0.0120 (~₹1.12)** | **$1.20** | **$12.05** |
| `gemini-3.1-flash-lite` (budget option) | $0.25 / $1.50 | $0.0088 (~₹0.82) | $0.88 | $8.82 |
| `gemini-3.5-flash-lite` (+3,500 thinking tok.) | $0.30 / $2.50 | $0.0208 (~₹1.93) | $2.08 | $20.80 |

Browser STT/TTS add **$0.00** variable API cost. Entry backend hosting (~$7/mo shared across 1,000 sessions/mo) adds **~$0.0070/session** (~$0.0190 all-in).

## 4. Next Steps

1. **Real-time neural speech & prosody:** Evaluate streaming STT/TTS (or Gemini Live audio models) to improve voice warmth, cross-browser reliability, and true vocal-tone sensitivity (benchmarking audio cost vs. ~$0.012 text baseline).
2. **Expanded fictional scenarios:** Add further aged-care communication situations (medication hesitation, sundowning reassurance, family handovers) authored with zero real resident data.
3. **Educator-reviewed rubrics & validation:** Co-design prompts, qualitative descriptors, and consent criteria with qualified aged-care trainers and dementia specialists.
4. **Accessibility & red-teaming:** Conduct multilingual/accent STT testing, keyboard/screen-reader audits, and adversarial safety testing for edge-case distress and prompt injection.
5. **Privacy-safe pilot evaluation:** Add formal consent, retention, and LMS integration safeguards before piloting with students under institutional oversight.
