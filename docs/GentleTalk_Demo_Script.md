# GentleTalk — 3-Minute Demo Video Script

**Target Duration:** 2 minutes 50 seconds – 2 minutes 58 seconds  
**Presenter:** Chandrashekhar M. Loni  
**Recommended Mode:** Live AI Mode (`GEMINI_API_KEY` set in `backend/.env`) — if recording in Local Demo Mode, explicitly state on camera that it is running Local Demo Mode.

---

## Pre-Recording Setup Checklist

1. Run `.\setup.ps1` once, add your `GEMINI_API_KEY` to `backend/.env` (optional but strongly recommended for the live AI demo), then run `.\start.ps1`.
2. Open **Google Chrome desktop** at `http://localhost:5173`.
3. Wear **wired headphones** so Margaret's spoken voice is captured cleanly via system audio without feeding back into your microphone.
4. Confirm scenario selector is set to **Variation A (Default)** for a reproducible demonstration.
5. Run one quick **Check microphone** click and confirm **"Microphone ready"**.
6. OBS Studio / Loom settings:
   - Resolution: `1920×1080`, 30 fps, MP4 (`H.264`, AAC 128 kbps).
   - Audio tracks: **Desktop Audio (Margaret's voice)** + **Mic/Aux (your voice)** both enabled and balanced (test 5 seconds first!).
   - Close unrelated tabs and silence Windows notifications (`Do Not Disturb`).

---

## Second-by-Second Script

### `0:00–0:15` — Introduction *(Screen 1: Intro)*
- **Action:** Show the GentleTalk intro screen cleanly framed.
- **Narration:**
  > "Hi, I'm Chandrashekhar Loni, and this is **GentleTalk** — a voice-first communication training prototype built for Gemini Education's assignment. It helps aged-care students practise speaking respectfully with Margaret, a fictional 82-year-old resident with mild memory loss who is reluctant to have a shower."

### `0:15–0:30` — Application Overview *(Screen 1: Intro)*
- **Action:** Gently point cursor to learning objectives, mic readiness button, privacy note, and **Live AI Mode** badge. Click **Start Practice**.
- **Narration:**
  > "Students see the scenario, learning objectives, and privacy disclosure before starting — without spoiling Margaret's hidden concerns. No real student or resident data is used, and everything stays in temporary session memory. Let's start practice."
- **Expected:** Screen transitions smoothly to Screen 2 and Margaret speaks her opening greeting aloud: *"Good morning, dear. A shower? Oh, I don't think I need one just now. Didn't I have one yesterday?"*

### `0:30–1:05` — Respectful Communication *(Screen 2: Live Voice)*
- **Action:** Click the microphone button and speak clearly (pause briefly between turns so Margaret replies by voice).
- **Student Turn 1:**
  > *"Good morning Margaret. My name is Alex. How are you feeling today?"*
- **Student Turn 2:**
  > *"Would you mind telling me what makes you uncomfortable about having a shower?"*
- **Student Turn 3:**
  > *"I understand. Would it help if I arranged a warm towel and gave you some privacy?"*
- **Expected:** Margaret greets Alex by name, gradually opens up about the cold bathroom, softens her tone, and reacts warmly to the warm towel and privacy offer.
- **Quick voice-over (if brief gap):** *"Notice how there are no hidden scores during the roleplay — you read Margaret naturally, just like real care."*

### `1:05–1:25` — Contextual Memory Demonstration *(Screen 2: Live Voice)*
- **Student Turn 4:**
  > *"Margaret, do you remember my name and what I promised to bring you?"*
- **Expected:** Margaret recalls both **Alex** and the **warm towel** (and/or privacy) accurately in character!
- **Narration:**
  > "Margaret remembers earlier context across turns while still keeping her mild memory loss natural and dignified."

### `1:25–1:45` — Forceful Communication Contrast *(Fresh Session)*
- **Action:** Click **End Session** briefly? Or click **End Session** later — wait: script checks **forceful session feedback** right after! Click **End Session** quickly (skip reading long), hit **Start New Session** → **Start Practice** (quick cut in edit or ~3 sec live).
- **Student Turn (rushed/forceful):**
  > *"Margaret, we are running late. You need to have your shower right now."*
- **Expected:** Margaret becomes guarded/reluctant and asserts her boundaries firmly rather than giving in.

### `1:45–2:05` — Personalised Feedback *(Screen 3: Feedback)*
- **Action:** Click **End Session** and let the Feedback screen load. Slowly scroll past **Communication**, **Consent**, **Dignity**, strength, improvement, and **Try saying**.
- **Narration:**
  > "Ending a session generates concise feedback on Communication, Consent, and Dignity — grounded in exact quotes from the student's transcript, with qualitative ratings instead of arbitrary percentages. Respecting an informed refusal is also treated as a valid positive outcome."

### `2:05–2:30` — Student Distress Safety Mechanism *(Fresh Session)*
- **Action:** Click **Start New Session** → **Start Practice**, tap mic, speak clearly:
- **Student Turn (distress):**
  > *"I'm feeling really overwhelmed and I don't think I can continue. I need to speak to someone."*
- **Expected:** Normal roleplay stops **immediately**, Margaret's dialogue is cancelled, microphone stops listening, the calm **Out of character · Training Assistant** panel appears, a neutral voice directs the student to their trainer/facilitator, and inputs disable. (Also briefly note: personal disclosures are excluded from feedback grading.)

### `2:30–2:50` — Architecture & Cost Summary *(Quick split or back on Intro)*
- **Narration:**
  > "Under the hood, GentleTalk pairs a React and TypeScript voice frontend with a FastAPI backend, modular Gemini API provider using single-pass structured JSON outputs, session-scoped memory, backend-validated state transitions with separate consent tracking, and two-layer safety overrides. With browser speech and `gemini-3.5-flash-lite`, a typical 5-minute session costs roughly one to two cents USD on the standard paid tier."

### `2:50–3:00` — Conclusion
- **Narration:**
  > "Thank you for watching — GentleTalk helps students practise calm, respectful, person-centred conversations before stepping into real aged care."

---

## Recording Notes on Honesty
- Never splice or stage fake AI output. If using Local Demo Mode because no API key is present, keep the **Local Demo Mode** badge visible and say so plainly.
- Double-check playback volume so both your voice and Margaret's voice are clearly audible.
- Export final file as `GentleTalk_Demo.mp4` and verify duration is ≤ 3:00.
