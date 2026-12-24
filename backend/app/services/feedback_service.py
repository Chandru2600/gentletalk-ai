"""End-of-session educational feedback generation with quote verification."""

import time
from app.models.schemas import FeedbackCriterion, FeedbackResponse, ModeType
from app.services.ai_service import AIProvider
from app.services.session_service import SessionData
from app.utils.text_utils import quote_exists_in_student_turns


async def generate_session_feedback(
    session: SessionData,
    provider: AIProvider,
    mode: ModeType,
    duration_seconds: int | None = None,
) -> FeedbackResponse:
    computed_duration = (
        duration_seconds
        if duration_seconds is not None
        else max(0, int(time.monotonic() - session.created_at))
    )
    student_messages = [m["text"] for m in session.roleplay_history if m["role"] == "student"]
    student_turns = len(student_messages)

    session.status = "ended"

    # Never grade or shame a student whose session paused for personal distress
    if session.safety_interrupted_ever:
        return FeedbackResponse(
            session_id=session.session_id,
            mode=mode,
            outcome_type="safety_paused_support",
            duration_seconds=computed_duration,
            student_turns=student_turns,
            overall_summary=(
                "This session was paused to prioritise your wellbeing. "
                "Personal disclosures are excluded from communication grading."
            ),
            criteria=[
                FeedbackCriterion(
                    category="Communication",
                    rating="Insufficient evidence",
                    feedback="Not graded because the simulation was paused for student support.",
                    evidence_quote=None,
                ),
                FeedbackCriterion(
                    category="Consent",
                    rating="Insufficient evidence",
                    feedback="Not graded because the simulation was paused for student support.",
                    evidence_quote=None,
                ),
                FeedbackCriterion(
                    category="Dignity",
                    rating="Insufficient evidence",
                    feedback="Not graded because the simulation was paused for student support.",
                    evidence_quote=None,
                ),
            ],
            strength="You paused when the exercise felt difficult — taking care of yourself is part of safe healthcare practice.",
            improvement="Check in with your trainer or facilitator before trying another practice conversation.",
            suggested_phrase="Before we continue this exercise, I'd like to talk through how I'm feeling with my trainer.",
            respectful_refusal_note=None,
            usage=None,
            session_usage_totals=session.usage_totals.model_copy(),
        )

    # Insufficient evidence for empty or very short conversations (< 2 meaningful turns)
    meaningful_turns = sum(1 for msg in student_messages if len(msg.strip().split()) >= 2)
    if student_turns == 0 or meaningful_turns < 1 or (student_turns < 2 and len(" ".join(student_messages).split()) < 6):
        return FeedbackResponse(
            session_id=session.session_id,
            mode=mode,
            outcome_type="insufficient_evidence",
            duration_seconds=computed_duration,
            student_turns=student_turns,
            overall_summary=(
                "There wasn't enough conversation yet to give fair feedback on communication, consent, and dignity. "
                "Try a few more turns with Margaret when you're ready."
            ),
            criteria=[
                FeedbackCriterion(
                    category="Communication",
                    rating="Insufficient evidence",
                    feedback="Not enough dialogue was recorded to assess listening, empathy, or explanations.",
                    evidence_quote=None,
                ),
                FeedbackCriterion(
                    category="Consent",
                    rating="Insufficient evidence",
                    feedback="Not enough dialogue was recorded to assess choice or permission-seeking.",
                    evidence_quote=None,
                ),
                FeedbackCriterion(
                    category="Dignity",
                    rating="Insufficient evidence",
                    feedback="Not enough dialogue was recorded to assess privacy, warmth, or independence.",
                    evidence_quote=None,
                ),
            ],
            strength="You started the practice session and explored the simulation environment.",
            improvement="Introduce yourself, ask Margaret what feels uncomfortable, and offer at least one gentle option.",
            suggested_phrase="Good morning Margaret, my name is Alex. How are you feeling this morning?",
            respectful_refusal_note=None,
            usage=None,
            session_usage_totals=session.usage_totals.model_copy(),
        )

    result = await provider.generate_feedback(
        transcript=list(session.roleplay_history),
        final_state=dict(session.state),
    )
    ai_fb = result.output
    session.add_usage(result.usage)

    # Verify any cited quotes actually appear verbatim in student messages (no fabricated evidence!)
    verified_criteria: list[FeedbackCriterion] = []
    for crit in ai_fb.criteria:
        quote = crit.evidence_quote
        if quote and not quote_exists_in_student_turns(quote, student_messages):
            quote = None
        verified_criteria.append(
            FeedbackCriterion(
                category=crit.category,
                rating=crit.rating,
                feedback=crit.feedback,
                evidence_quote=quote,
            )
        )

    # Explicit positive framing when Margaret deferred or declined respectfully
    refusal_note = None
    final_consent = str(session.state.get("consent_status", "undecided"))
    neg_count = int(session.state.get("negative_turns_count", 0))
    if final_consent in {"deferred", "declined", "withdrawn"} and neg_count == 0:
        refusal_note = (
            "Respecting Margaret's decision to wait or decline is a valid, positive outcome. "
            "Person-centred care is measured by how you communicate and uphold consent — not by forcing a shower."
        )
    elif final_consent == "deferred":
        refusal_note = (
            "Agreeing to revisit the shower later honours autonomy while leaving space for future care."
        )

    return FeedbackResponse(
        session_id=session.session_id,
        mode=mode,
        outcome_type="evaluated",
        duration_seconds=computed_duration,
        student_turns=student_turns,
        overall_summary=ai_fb.overall_summary,
        criteria=verified_criteria,
        strength=ai_fb.strength,
        improvement=ai_fb.improvement,
        suggested_phrase=ai_fb.suggested_phrase,
        respectful_refusal_note=refusal_note,
        usage=result.usage,
        session_usage_totals=session.usage_totals.model_copy(),
    )
