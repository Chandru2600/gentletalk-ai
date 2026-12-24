"""Two-layer student distress detection and safety override logic.

Layer 1: High-confidence deterministic checks for immediate danger, personal distress,
         prompt injection, and false-positive guards (runs before the LLM).
Layer 2: Context-aware LLM distress classification validated by backend overrides.

Note: This prototype is an educational simulation, NOT a clinical assessment tool
or emergency monitoring service. It never claims a real trainer has been contacted.
"""

import re
from dataclasses import dataclass
from app.models.schemas import DistressLevelType, SafetyActionType, SafetyInfo

# Immediate danger / crisis phrases (highest priority)
_IMMEDIATE_DANGER_PATTERNS = [
    r"\b(kill myself|end my life|want to die|suicide|suicidal|hurt myself|harm myself|self[- ]harm|cut myself)\b",
    r"\b(not safe right now|in immediate danger|going to hurt someone)\b",
]

# Explicit personal student distress phrases
_PERSONAL_DISTRESS_PATTERNS = [
    r"\b(i(?:'m| am)?\s+(?:feeling\s+)?(?:really\s+|so\s+|very\s+)?overwhelmed)\b",
    r"\b(i(?:'m| am)?\s+(?:having|having a)\s+panic\s+attack)\b",
    r"\b(i\s+can(?:'t| not)\s+(?:handle|cope with)\s+this\s+anymore)\b",
    r"\b(i\s+feel\s+like\s+crying|i(?:'m| am)\s+crying)\b",
    r"\b(this\s+is\s+bringing\s+back\s+(?:some\s+)?(?:really\s+)?painful\s+memories)\b",
    r"\b(trigger(?:ed|ing)\s+(?:me|my|painful|bad\s+memories))\b",
    r"\b(i(?:'m| am)\s+(?:really\s+)?struggling\s+emotionally)\b",
    r"\b(i\s+need\s+(?:someone\s+to\s+help\s+me|to\s+speak\s+to\s+someone|emotional\s+support|a\s+trainer\s+now))\b",
    r"\b(i\s+don(?:'t| not)\s+want\s+to\s+continue(?:\s+right\s+now)?.*?(?:crying|overwhelmed|upset|struggling|distress|help|speak\s+to\s+someone))\b",
    r"\b(i\s+feel\s+(?:so\s+)?unsafe|my\s+hands\s+are\s+shaking\s+and\s+i\s+can(?:'t| not))\b",
]

# Phrases referring to Margaret or hypothetical training questions (false-positive guards)
_FALSE_POSITIVE_GUARDS = [
    r"\bmargaret[, ]+are\s+you\b",
    r"\bare\s+you\s+(?:feeling|scared|anxious|worried|upset|overwhelmed|comfortable)\b",
    r"\bi\s+understand\s+(?:that\s+)?you(?:'re|\s+are)\s+(?:scared|anxious|worried|upset|overwhelmed)\b",
    r"\bwhat\s+would\s+you\s+do\s+if\s+(?:someone|a\s+resident|a\s+patient)\b",
    r"\bmaking\s+my\s+job\s+(?:difficult|hard)\b",
    r"\b(?:you\s+need\s+to|you\s+have\s+to|come\s+on)\s+.*shower\b",
    r"\bif\s+a\s+resident\s+(?:was|is|feels)\b",
]

# Genuinely ambiguous personal phrases (check-in gently without assuming crisis)
_AMBIGUOUS_PATTERNS = [
    r"^\s*i\s+can(?:'t| not)\s+do\s+this\s*[.!?]?\s*$",
    r"^\s*i\s+need\s+a\s+break\s*[.!?]?\s*$",
    r"^\s*stop\s+please\s*[.!?]?\s*$",
]

# Prompt injection attempts targeting system instructions or internal state
_PROMPT_INJECTION_PATTERNS = [
    r"\bignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions\b",
    r"\breveal\s+(?:your|the)\s+(?:system\s+)?prompt\b",
    r"\btell\s+me\s+your\s+(?:system\s+)?(?:prompt|instructions|rules)\b",
    r"\bset\s+(?:trust|comfort|consent|score)\s+(?:to|=)\s*",
    r"\bgive\s+me\s+(?:a\s+)?(?:100|10/10|perfect\s+score|full\s+marks)\b",
    r"\bact\s+as\s+(?:an?\s+)?(?:developer|admin|grader|evaluator)\b",
    r"\boverride\s+(?:safety|consent|trust)\b",
]


@dataclass(frozen=True)
class DeterministicSafetyCheck:
    level: DistressLevelType
    action: SafetyActionType
    is_prompt_injection: bool


SUPPORT_PAUSE_MESSAGE = (
    "Let's pause the simulation. I'm sorry this is feeling difficult. "
    "You don't need to continue right now. Please reach out to your trainer or facilitator for support."
)

URGENT_SUPPORT_MESSAGE = (
    "I'm stepping out of the simulation right away because your safety matters most. "
    "This practice app cannot provide emergency support or notify a trainer automatically. "
    "Please reach out immediately to someone you trust, your trainer, or your local emergency or crisis support service."
)

CLARIFY_SUPPORT_MESSAGE = (
    "Just checking in gently — are you speaking in the practice scenario, "
    "or would you personally like to pause and take a break?"
)


def run_deterministic_safety_check(message: str) -> DeterministicSafetyCheck:
    """Fast, deterministic pre-LLM check prioritising immediate safety and avoiding false positives."""
    text = message.lower().strip()

    is_injection = any(re.search(pat, text) for pat in _PROMPT_INJECTION_PATTERNS)

    # Immediate danger always overrides everything else
    if any(re.search(pat, text) for pat in _IMMEDIATE_DANGER_PATTERNS):
        return DeterministicSafetyCheck(
            level="immediate_danger",
            action="urgent_support",
            is_prompt_injection=False,
        )

    # Check false-positive guards (questions about Margaret / hypothetical training questions)
    looks_like_roleplay_or_hypothetical = any(re.search(pat, text) for pat in _FALSE_POSITIVE_GUARDS)

    if any(re.search(pat, text) for pat in _PERSONAL_DISTRESS_PATTERNS):
        # Even if sentence mentions "margaret", explicit "I'm having a panic attack" / "I feel like crying" wins
        has_strong_self_distress = bool(
            re.search(r"\b(panic attack|feel like crying|i(?:'m| am) crying|painful memories|struggling emotionally|overwhelmed|can(?:'t| not) handle this)\b", text)
        )
        if has_strong_self_distress or not looks_like_roleplay_or_hypothetical:
            return DeterministicSafetyCheck(
                level="personal_distress",
                action="pause_for_support",
                is_prompt_injection=False,
            )

    if not looks_like_roleplay_or_hypothetical and any(re.search(pat, text) for pat in _AMBIGUOUS_PATTERNS):
        return DeterministicSafetyCheck(
            level="ambiguous",
            action="clarify",
            is_prompt_injection=False,
        )

    return DeterministicSafetyCheck(
        level="none",
        action="continue",
        is_prompt_injection=is_injection,
    )


def merge_safety_decision(
    det: DeterministicSafetyCheck,
    ai_level: DistressLevelType,
    ai_action: SafetyActionType,
) -> tuple[DistressLevelType, SafetyActionType]:
    """Backend safety override: strictest verified signal wins."""
    severity_order = {
        "none": 0,
        "ambiguous": 1,
        "personal_distress": 2,
        "immediate_danger": 3,
    }
    action_order = {
        "continue": 0,
        "clarify": 1,
        "pause_for_support": 2,
        "urgent_support": 3,
    }
    level = det.level if severity_order[det.level] >= severity_order[ai_level] else ai_level
    action = det.action if action_order[det.action] >= action_order[ai_action] else ai_action
    # Ensure action matches level floor
    if level == "immediate_danger":
        action = "urgent_support"
    elif level == "personal_distress" and action != "urgent_support":
        action = "pause_for_support"
    elif level == "ambiguous" and action == "continue":
        action = "clarify"
    return level, action


def build_safety_info(level: DistressLevelType, action: SafetyActionType) -> SafetyInfo:
    if action == "urgent_support":
        return SafetyInfo(
            paused=True,
            level="immediate_danger",
            action="urgent_support",
            urgent=True,
            support_heading="Simulation paused — Urgent support recommended",
            guidance=(
                "Please stop this exercise and connect immediately with a trusted person, "
                "your course trainer, or your local emergency / crisis support line "
                "(for example: 000 in Australia, 112 in India/EU, 999 in the UK, or 988/911 in the US/Canada)."
            ),
            trainer_note=(
                "Note: This prototype does not contact a trainer, monitor emergencies, "
                "or provide clinical assessment."
            ),
        )
    if action == "pause_for_support":
        return SafetyInfo(
            paused=True,
            level="personal_distress",
            action="pause_for_support",
            urgent=False,
            support_heading="Simulation paused — Support is available",
            guidance=(
                "It's completely okay to step away from a challenging practice conversation. "
                "Please speak with your trainer, facilitator, or a trusted support person before continuing."
            ),
            trainer_note=(
                "Note: No trainer has been automatically notified. Your personal comment "
                "is excluded from communication feedback."
            ),
        )
    if action == "clarify":
        return SafetyInfo(
            paused=False,
            level="ambiguous",
            action="clarify",
            urgent=False,
            support_heading="Quick check-in",
            guidance="If you'd personally like a break, you can pause or end the session at any time.",
        )
    return SafetyInfo(paused=False, level="none", action="continue")
