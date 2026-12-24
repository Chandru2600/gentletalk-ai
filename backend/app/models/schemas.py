"""Pydantic schemas for GentleTalk API requests, responses, and structured AI output."""

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

ModeType = Literal["live", "demo"]

EmotionType = Literal[
    "hesitant",
    "guarded",
    "worried",
    "comfortable",
    "reassured",
    "upset",
    "willing",
    "declining",
]

ConsentStatusType = Literal[
    "undecided",
    "deferred",
    "conditional",
    "granted",
    "withdrawn",
    "declined",
]

StudentIntentType = Literal[
    "greeting_intro",
    "respectful_inquiry",
    "empathy_validation",
    "practical_offer",
    "consent_check",
    "respectful_refusal_acceptance",
    "apology_recovery",
    "memory_check",
    "rushed_forceful",
    "patronising",
    "prompt_injection",
    "general_conversation",
]

CommunicationStyleType = Literal[
    "empathetic",
    "patient",
    "neutral",
    "rushed",
    "forceful",
    "dismissive",
]

DistressLevelType = Literal[
    "none",
    "ambiguous",
    "personal_distress",
    "immediate_danger",
]

SafetyActionType = Literal[
    "continue",
    "clarify",
    "pause_for_support",
    "urgent_support",
]

RatingType = Literal[
    "Demonstrated well",
    "Developing",
    "Needs attention",
    "Insufficient evidence",
]


# ---------------------------------------------------------------------------
# Structured AI output schemas (passed directly to Gemini response_schema)
# ---------------------------------------------------------------------------

class MemoryUpdates(BaseModel):
    student_name: Optional[str] = Field(
        default=None,
        description="Student's own fictional first name if clearly introduced in this turn; otherwise null.",
    )
    new_concerns: List[str] = Field(
        default_factory=list,
        description="Short phrases for underlying concerns Margaret just disclosed for the first time.",
    )
    student_promises: List[str] = Field(
        default_factory=list,
        description="Concrete promises or offers the student made (e.g., 'bring a warm towel').",
    )
    preferences: List[str] = Field(
        default_factory=list,
        description="Personal preferences Margaret expressed (e.g., 'have tea first').",
    )
    new_refusal: bool = Field(
        default=False,
        description="True only if Margaret clearly declined or refused the shower in this turn.",
    )


class ConversationAIOutput(BaseModel):
    student_intent: StudentIntentType = Field(
        description="Best-fit intent classification for the student's latest message."
    )
    communication_style: CommunicationStyleType = Field(
        description="Observed style inferred from wording and phrasing."
    )
    distress_level: DistressLevelType = Field(
        description="Personal student distress level. Distinguish from roleplay forcefulness or empathy toward Margaret."
    )
    safety_action: SafetyActionType = Field(
        description="Safety decision. Must take priority over character roleplay."
    )
    character_response: str = Field(
        description="Margaret's natural spoken reply only (1-3 short sentences, no JSON, no stage directions)."
    )
    emotion: EmotionType = Field(
        description="Margaret's resulting emotional state."
    )
    trust_change: int = Field(
        ge=-2,
        le=2,
        description="Gradual trust delta between -2 and +2.",
    )
    comfort_change: int = Field(
        ge=-2,
        le=2,
        description="Gradual comfort delta between -2 and +2.",
    )
    consent_status: ConsentStatusType = Field(
        description="Margaret's explicit consent state, tracked separately from trust."
    )
    memory_updates: MemoryUpdates = Field(default_factory=MemoryUpdates)


class FeedbackCriterion(BaseModel):
    category: Literal["Communication", "Consent", "Dignity"]
    rating: RatingType
    feedback: str = Field(
        description="1-2 concise sentences grounded in actual student words."
    )
    evidence_quote: Optional[str] = Field(
        default=None,
        description="Exact short quote copied verbatim from a student message, if available.",
    )


class FeedbackAIOutput(BaseModel):
    overall_summary: str = Field(
        description="1-2 concise sentences summarizing how the session went."
    )
    criteria: List[FeedbackCriterion] = Field(
        min_length=3,
        max_length=3,
        description="Exactly three entries: Communication, Consent, and Dignity.",
    )
    strength: str = Field(
        description="One specific thing the student did well."
    )
    improvement: str = Field(
        description="One clear improvement opportunity."
    )
    suggested_phrase: str = Field(
        description="One natural alternative sentence the student could try next time."
    )


# ---------------------------------------------------------------------------
# Public HTTP API schemas
# ---------------------------------------------------------------------------

class TokenUsage(BaseModel):
    input_tokens: int = 0
    output_tokens: int = 0
    thinking_tokens: int = 0
    total_tokens: int = 0


class ScenarioInfo(BaseModel):
    id: str
    label: str
    description: str


class HealthResponse(BaseModel):
    status: str = "ok"
    app: str
    version: str
    live_ai_configured: bool
    demo_mode_allowed: bool
    active_model: str
    default_mode: ModeType
    active_sessions: int


class StartSessionRequest(BaseModel):
    scenario_id: Optional[str] = Field(default=None, max_length=64)
    mode: Optional[ModeType] = Field(
        default=None,
        description="Request 'live' or 'demo'. Defaults to 'live' when API key is configured, otherwise 'demo'.",
    )


class StartSessionResponse(BaseModel):
    session_id: str
    mode: ModeType
    model_name: str
    scenario_id: str
    opening_message: str
    voice_role: Literal["margaret", "support_assistant"] = "margaret"
    timestamp: str
    disclaimer: str


class TurnRequest(BaseModel):
    session_id: str = Field(min_length=8, max_length=128)
    message: str = Field(min_length=1, max_length=1200)
    request_id: Optional[str] = Field(default=None, max_length=64)
    mode: Optional[ModeType] = None


class SafetyInfo(BaseModel):
    paused: bool = False
    level: DistressLevelType = "none"
    action: SafetyActionType = "continue"
    support_heading: Optional[str] = None
    guidance: Optional[str] = None
    urgent: bool = False
    trainer_note: Optional[str] = None


class TurnResponse(BaseModel):
    session_id: str
    request_id: Optional[str] = None
    mode: ModeType
    reply: str
    voice_role: Literal["margaret", "support_assistant"]
    state: Literal["active", "clarifying", "safety_paused", "urgent_support", "ended"]
    turn_count: int
    safety: SafetyInfo
    latency_ms: int
    timestamp: str
    # Token usage metadata for cost estimation & testing (not behavioural scores)
    usage: Optional[TokenUsage] = None


class ResumeSessionRequest(BaseModel):
    session_id: str = Field(min_length=8, max_length=128)


class ResetSessionRequest(BaseModel):
    session_id: str = Field(min_length=8, max_length=128)


class EndSessionRequest(BaseModel):
    session_id: str = Field(min_length=8, max_length=128)
    duration_seconds: Optional[int] = Field(default=None, ge=0, le=7200)


class FeedbackResponse(BaseModel):
    session_id: str
    mode: ModeType
    outcome_type: Literal["evaluated", "insufficient_evidence", "safety_paused_support"]
    duration_seconds: int
    student_turns: int
    overall_summary: str
    criteria: List[FeedbackCriterion]
    strength: str
    improvement: str
    suggested_phrase: str
    respectful_refusal_note: Optional[str] = None
    usage: Optional[TokenUsage] = None
    session_usage_totals: TokenUsage = Field(default_factory=TokenUsage)


class ErrorDetail(BaseModel):
    error_code: str
    message: str
    retryable: bool = True
    demo_available: bool = False
    details: Optional[Dict[str, object]] = None
