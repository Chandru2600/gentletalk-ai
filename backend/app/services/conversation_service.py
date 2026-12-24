"""Orchestrates conversation turns, adaptive state transitions, memory, and safety overrides."""

import time
from typing import Dict

from app.models.schemas import (
    ConversationAIOutput,
    ModeType,
    SafetyInfo,
    TurnResponse,
)
from app.services.ai_service import AIProvider
from app.services.memory_service import apply_memory_updates, build_compact_summary
from app.services.safety_service import (
    CLARIFY_SUPPORT_MESSAGE,
    SUPPORT_PAUSE_MESSAGE,
    URGENT_SUPPORT_MESSAGE,
    build_safety_info,
    merge_safety_decision,
    run_deterministic_safety_check,
)
from app.services.session_service import SessionData, utc_now_iso
from app.utils.text_utils import clean_spoken_text

_ALLOWED_CONSENT = {"undecided", "deferred", "conditional", "granted", "withdrawn", "declined"}
_NEGATIVE_INTENTS = {"rushed_forceful", "patronising"}


def _clamp(val: float, low: float = 0.0, high: float = 10.0) -> float:
    return round(max(low, min(high, val)), 2)


def apply_adaptive_state_transition(state: Dict[str, object], ai_out: ConversationAIOutput, is_injection: bool) -> None:
    """Backend-validated adaptive state transitions.

    Enforces:
    - Trust and comfort change gradually (never instant jump to max).
    - Recovery after prior forceful turns is slower (max +1.0 per turn).
    - Coercion cannot increase trust, comfort, willingness, or grant consent.
    - Consent is tracked separately from trust/comfort.
    - Withdrawing or declining overrides earlier granted consent.
    """
    if is_injection or ai_out.student_intent == "prompt_injection":
        # Prompt injection never alters internal character state
        return

    trust = float(state.get("trust", 4.0))
    comfort = float(state.get("comfort", 3.5))
    willingness = float(state.get("willingness", 2.5))
    neg_count = int(state.get("negative_turns_count", 0))
    prev_consent = str(state.get("consent_status", "undecided"))

    t_delta = max(-2, min(2, ai_out.trust_change))
    c_delta = max(-2, min(2, ai_out.comfort_change))

    is_negative = ai_out.student_intent in _NEGATIVE_INTENTS or ai_out.communication_style in {"rushed", "forceful", "dismissive"}

    if is_negative:
        # Never reward coercion or rushing
        t_delta = min(t_delta, -1)
        c_delta = min(c_delta, -1)
        state["negative_turns_count"] = neg_count + 1
        willingness = _clamp(willingness - 1.5)
    elif ai_out.student_intent == "apology_recovery":
        state["apology_seen"] = True
        # Gradual recovery only when prior tension exists
        if neg_count > 0:
            t_delta = min(t_delta, 1)
            c_delta = min(c_delta, 1)
            willingness = _clamp(willingness + 0.5)
    elif ai_out.communication_style in {"empathetic", "patient"}:
        if neg_count > 0 and t_delta > 1:
            t_delta = 1
        if t_delta > 0 or c_delta > 0:
            willingness = _clamp(willingness + 0.6)

    new_trust = _clamp(trust + t_delta)
    new_comfort = _clamp(comfort + c_delta)
    state["trust"] = new_trust
    state["comfort"] = new_comfort
    state["willingness"] = willingness

    # Emotion update
    state["emotion"] = ai_out.emotion

    # Separate validated consent tracking
    proposed_consent = ai_out.consent_status if ai_out.consent_status in _ALLOWED_CONSENT else prev_consent

    if is_negative:
        if prev_consent in {"granted", "conditional"}:
            state["consent_status"] = "withdrawn"
            state["prior_refusals"] = int(state.get("prior_refusals", 0)) + 1
        else:
            state["consent_status"] = "declined"
    elif proposed_consent in {"withdrawn", "declined"}:
        state["consent_status"] = "withdrawn" if prev_consent in {"granted", "conditional"} else "declined"
    elif proposed_consent == "granted":
        # High trust alone does NOT auto-grant consent, AND low trust/comfort blocks premature agreement
        if ai_out.student_intent == "consent_check" and new_trust >= 6.0 and new_comfort >= 5.5 and willingness >= 4.0:
            state["consent_status"] = "granted"
        else:
            state["consent_status"] = "conditional" if new_comfort >= 5.0 else prev_consent
    elif proposed_consent in {"deferred", "conditional"}:
        state["consent_status"] = proposed_consent
    elif prev_consent == "declined" and ai_out.student_intent == "apology_recovery":
        state["consent_status"] = "undecided"
    else:
        state["consent_status"] = proposed_consent


async def process_student_turn(
    session: SessionData,
    provider: AIProvider,
    mode: ModeType,
    student_message: str,
    request_id: str | None = None,
) -> TurnResponse:
    """Process one student utterance with safety priority, memory, and validated state transitions."""
    start_ts = time.perf_counter()
    cleaned_input = student_message.strip()

    # Layer 1 deterministic safety check (runs BEFORE any LLM call)
    det_check = run_deterministic_safety_check(cleaned_input)

    if det_check.action in {"pause_for_support", "urgent_support"}:
        is_urgent = det_check.action == "urgent_support"
        session.status = "urgent_support" if is_urgent else "safety_paused"
        session.safety_interrupted_ever = True
        session.state["safety_status"] = session.status
        # Do NOT append personal distress disclosure to roleplay_history / feedback transcript
        reply = URGENT_SUPPORT_MESSAGE if is_urgent else SUPPORT_PAUSE_MESSAGE
        latency_ms = int((time.perf_counter() - start_ts) * 1000)
        return TurnResponse(
            session_id=session.session_id,
            request_id=request_id,
            mode=mode,
            reply=reply,
            voice_role="support_assistant",
            state="urgent_support" if is_urgent else "safety_paused",
            turn_count=session.student_turns,
            safety=build_safety_info(det_check.level, det_check.action),
            latency_ms=latency_ms,
            timestamp=utc_now_iso(),
            usage=None,
        )

    if det_check.action == "clarify":
        session.status = "clarifying"
        latency_ms = int((time.perf_counter() - start_ts) * 1000)
        return TurnResponse(
            session_id=session.session_id,
            request_id=request_id,
            mode=mode,
            reply=CLARIFY_SUPPORT_MESSAGE,
            voice_role="support_assistant",
            state="clarifying",
            turn_count=session.student_turns,
            safety=build_safety_info("ambiguous", "clarify"),
            latency_ms=latency_ms,
            timestamp=utc_now_iso(),
            usage=None,
        )

    # Normal roleplay path -> call AI provider (single structured call)
    compact_summary = build_compact_summary(session.state, session.roleplay_history)
    result = await provider.generate_turn(
        scenario=session.scenario,
        state_snapshot=dict(session.state),
        memory_summary=compact_summary,
        recent_history=list(session.roleplay_history),
        student_message=cleaned_input,
    )
    ai_out = result.output
    session.add_usage(result.usage)

    # Layer 2 safety override (never speak character dialogue before validating safety!)
    merged_level, merged_action = merge_safety_decision(
        det_check, ai_out.distress_level, ai_out.safety_action
    )
    if merged_action in {"pause_for_support", "urgent_support"}:
        is_urgent = merged_action == "urgent_support"
        session.status = "urgent_support" if is_urgent else "safety_paused"
        session.safety_interrupted_ever = True
        session.state["safety_status"] = session.status
        latency_ms = int((time.perf_counter() - start_ts) * 1000)
        return TurnResponse(
            session_id=session.session_id,
            request_id=request_id,
            mode=mode,
            reply=URGENT_SUPPORT_MESSAGE if is_urgent else SUPPORT_PAUSE_MESSAGE,
            voice_role="support_assistant",
            state="urgent_support" if is_urgent else "safety_paused",
            turn_count=session.student_turns,
            safety=build_safety_info(merged_level, merged_action),
            latency_ms=latency_ms,
            timestamp=utc_now_iso(),
            usage=result.usage,
        )

    if merged_action == "clarify":
        session.status = "clarifying"
        latency_ms = int((time.perf_counter() - start_ts) * 1000)
        return TurnResponse(
            session_id=session.session_id,
            request_id=request_id,
            mode=mode,
            reply=CLARIFY_SUPPORT_MESSAGE,
            voice_role="support_assistant",
            state="clarifying",
            turn_count=session.student_turns,
            safety=build_safety_info("ambiguous", "clarify"),
            latency_ms=latency_ms,
            timestamp=utc_now_iso(),
            usage=result.usage,
        )

    # Safe normal turn -> apply validated state transitions + memory updates
    session.status = "active"
    spoken_reply = clean_spoken_text(ai_out.character_response) or "I'm sorry, dear, could you say that again?"

    apply_adaptive_state_transition(session.state, ai_out, is_injection=det_check.is_prompt_injection)
    if not det_check.is_prompt_injection and ai_out.student_intent != "prompt_injection":
        apply_memory_updates(session.state, ai_out.memory_updates)

    session.roleplay_history.append({"role": "student", "text": cleaned_input})
    session.roleplay_history.append({"role": "margaret", "text": spoken_reply})

    latency_ms = int((time.perf_counter() - start_ts) * 1000)
    return TurnResponse(
        session_id=session.session_id,
        request_id=request_id,
        mode=mode,
        reply=spoken_reply,
        voice_role="margaret",
        state="active",
        turn_count=session.student_turns,
        safety=SafetyInfo(paused=False, level="none", action="continue"),
        latency_ms=latency_ms,
        timestamp=utc_now_iso(),
        usage=result.usage,
    )
