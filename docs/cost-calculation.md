# GentleTalk — Cost Per Session Calculation

**Date checked:** 23 December 2026  
**Currency assumption:** 1 USD ≈ ₹92.70 INR (December 2026 prevailing rate range ~₹91.99–₹93.10; source: Trading Economics / Investing.com USD/INR).

> **Transparency note:** No live `GEMINI_API_KEY` was configured in this build environment, so token counts below are **documented, reproducible estimates** based on our actual prompt lengths and Pydantic schemas. Once a live key is configured, `TurnResponse.usage` and `FeedbackResponse.session_usage_totals` record **actual Gemini API `usage_metadata` token counts** for every live session so these figures can be replaced directly with measured averages.

---

## 1. Official Pricing Sources (Checked 23 December 2026)

- **Gemini Developer API Pricing:** https://ai.google.dev/gemini-api/docs/pricing
- **Gemini Models Overview:** https://ai.google.dev/gemini-api/docs/models

| Model | Standard Paid Input (Text) | Standard Paid Output (incl. thinking) | Context Cache Read |
|---|---:|---:|---:|
| **`gemini-3.5-flash-lite` (default)** | $0.30 / 1M tokens | $2.50 / 1M tokens | $0.03 / 1M tokens |
| **`gemini-3.1-flash-lite` (budget option)** | $0.25 / 1M tokens | $1.50 / 1M tokens | $0.025 / 1M tokens |

- **Free Tier vs. Paid Tier:** Google AI Studio offers a limited free tier for prototyping, but free-tier prompts may be used under Google's product-improvement terms and are subject to strict rate limits. **Production or pilot educational deployments should use the Standard Paid tier** (and review applicable data-processing terms) — never rely on free tiers remaining available indefinitely.
- **Note on deprecated model:** `gemini-2.5-flash` is deprecated in AI Studio (routing to `gemini-3.5-flash-lite`), which is why GentleTalk defaults to `gemini-3.5-flash-lite` and keeps `GEMINI_MODEL` configurable in `backend/.env`.

---

## 2. Example Session Assumptions

- **Duration:** 5 minutes
- **Turns:** 14 student turns (single combined structured JSON call per turn handling intent, communication style, safety check, memory extraction, state deltas, and Margaret's spoken reply)
- **Feedback:** 1 separate structured JSON call at session end
- **Total Gemini API requests:** 15 requests (when no deterministic Layer 1 safety bypass fires)
- **Voice input (STT):** Browser Web Speech API — **$0.00 variable API cost**
- **Voice output (TTS):** Browser SpeechSynthesis API — **$0.00 variable API cost**
- **Hosting allocation assumption:** Entry backend (~$7/month, e.g., Render Starter) + static frontend hobby/entry tier ($0/month) across 1,000 sessions/month ≈ **$0.0070/session** (shown separately from variable AI cost).

### Token Budget Breakdown

| Component | Requests | Avg Input Tokens / Call | Total Input Tokens | Avg Output Tokens / Call | Total Output Tokens |
|---|---:|---:|---:|---:|---:|
| System prompt + schemas | 14 | 1,150 | 16,100 | — | — |
| State snapshot + memory summary | 14 | 130 | 1,820 | — | — |
| Recent history window (capped at 14 msgs) | 14 | 220 | 3,080 | — | — |
| Wrapped student utterance | 14 | 40 | 560 | — | — |
| Turn structured JSON reply | 14 | — | — | 130 | 1,820 |
| End-of-session feedback call | 1 | 1,100 | 1,100 | 280 | 280 |
| **Session Total (base, `thinking_budget=0`)** | **15** | — | **22,660** | — | **2,100** |

---

## 3. Reproducible Cost Formulas

```text
Input cost  = (total_input_tokens  / 1,000,000) × input_price_per_1M
Output cost = (total_output_tokens / 1,000,000) × output_price_per_1M
Total cost  = input_cost + output_cost + voice_cost + allocated_hosting_cost
```

### Default Model (`gemini-3.5-flash-lite`)

- Input cost = `(22,660 / 1,000,000) × $0.30` = **$0.006798**
- Output cost = `(2,100 / 1,000,000) × $2.50` = **$0.005250**
- Variable AI cost per session = **`$0.01205`** (~1.2 cents USD / **~₹1.12 INR**)
- Voice API cost (browser native) = **$0.00**
- Allocated hosting (at 1,000 sessions/mo) = **$0.0070**
- **All-in estimate (at 1,000 sessions/mo):** **`$0.01905` / session** (~**₹1.77 INR**)

### Comparison & Sensitivity Table

| Scenario | AI Cost / Session (USD) | AI Cost / Session (INR) | 100 Sessions (USD) | 1,000 Sessions (USD) |
|---|---:|---:|---:|---:|
| **`gemini-3.5-flash-lite` (default, base)** | **$0.0120** | **₹1.12** | **$1.20** | **$12.05** |
| `gemini-3.1-flash-lite` (budget alternative) | $0.0088 | ₹0.82 | $0.88 | $8.82 |
| `gemini-3.5-flash-lite` (+250 thinking tokens/turn = +3,500 out) | $0.0208 | ₹1.93 | $2.08 | $20.80 |
| `gemini-3.5-flash-lite` + optional hosting ($7/mo @ 1,000 sessions) | $0.0190 | ₹1.77 | — | $19.05 |

### Why Costs Stay So Low

1. **Single structured request per turn** instead of 3–4 separate calls (classification + safety + memory + reply).
2. **Sliding history window + compact summary** (caps recent history at 14 messages so token cost stays bounded on longer chats).
3. **`thinking_budget=0` when supported** avoids paying output rates for hidden reasoning tokens on short conversational turns.
4. **Browser-native Web Speech / SpeechSynthesis** keeps voice cost at $0 during the prototype phase.
5. **Deterministic Layer 1 safety bypass** handles obvious distress phrases locally with 0 LLM tokens and lowest latency.
6. **Optional paid voice upgrade note:** Adding commercial cloud STT/TTS or real-time native speech-to-speech (e.g., Gemini Live audio models at ~$0.005/min audio in and ~$0.018/min audio out on Standard tier) would increase variable voice cost meaningfully and should be benchmarked before pilot rollout.
