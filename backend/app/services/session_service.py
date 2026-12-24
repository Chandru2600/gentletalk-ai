"""In-memory, session-isolated storage with automatic TTL cleanup.

No conversations or microphone recordings are persisted to disk or a database.
"""

import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from threading import Lock
from typing import Dict, List, Optional

from app.character.margaret_profile import ConcernScenario, MARGARET_PROFILE, get_scenario
from app.models.schemas import ModeType, TokenUsage


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class SessionData:
    session_id: str
    mode: ModeType
    model_name: str
    scenario: ConcernScenario
    created_at: float = field(default_factory=time.monotonic)
    last_activity: float = field(default_factory=time.monotonic)
    started_at_iso: str = field(default_factory=utc_now_iso)
    status: str = "active"  # active | clarifying | safety_paused | urgent_support | ended
    safety_interrupted_ever: bool = False
    latest_request_seq: int = 0
    # Roleplay-only messages (excludes student personal distress disclosures from grading)
    roleplay_history: List[Dict[str, str]] = field(default_factory=list)
    state: Dict[str, object] = field(default_factory=dict)
    usage_totals: TokenUsage = field(default_factory=TokenUsage)

    def add_usage(self, usage: TokenUsage) -> None:
        self.usage_totals.input_tokens += usage.input_tokens
        self.usage_totals.output_tokens += usage.output_tokens
        self.usage_totals.thinking_tokens += usage.thinking_tokens
        self.usage_totals.total_tokens += usage.total_tokens

    @property
    def student_turns(self) -> int:
        return sum(1 for m in self.roleplay_history if m["role"] == "student")


def create_initial_state(scenario: ConcernScenario) -> Dict[str, object]:
    return {
        "trust": 4.0,
        "comfort": 3.5,
        "willingness": 2.5,
        "emotion": "hesitant",
        "consent_status": "undecided",
        "current_concern": scenario.id,
        "disclosed_concerns": [],
        "student_name": None,
        "student_promises": [],
        "preferences": [],
        "prior_refusals": 0,
        "negative_turns_count": 0,
        "apology_seen": False,
        "safety_status": "clear",
    }


class SessionStore:
    """Thread-safe in-memory session store with TTL expiration.

    # ponytail: in-memory store for single-instance MVP; swap to Redis/encrypted store for multi-node scale.
    """

    def __init__(self, ttl_minutes: int = 30, max_sessions: int = 200) -> None:
        self._ttl_seconds = ttl_minutes * 60
        self._max_sessions = max_sessions
        self._sessions: Dict[str, SessionData] = {}
        self._lock = Lock()

    def _cleanup_locked(self) -> None:
        now = time.monotonic()
        expired = [
            sid for sid, data in self._sessions.items()
            if (now - data.last_activity) > self._ttl_seconds
        ]
        for sid in expired:
            self._sessions.pop(sid, None)
        if len(self._sessions) >= self._max_sessions:
            # Evict oldest idle session
            oldest_sid = min(self._sessions, key=lambda s: self._sessions[s].last_activity)
            self._sessions.pop(oldest_sid, None)

    def create(self, scenario_id: Optional[str], mode: ModeType, model_name: str) -> SessionData:
        scenario = get_scenario(scenario_id)
        opening = str(MARGARET_PROFILE["opening_line"])
        sid = str(uuid.uuid4())
        session = SessionData(
            session_id=sid,
            mode=mode,
            model_name=model_name,
            scenario=scenario,
            state=create_initial_state(scenario),
            roleplay_history=[{"role": "margaret", "text": opening}],
        )
        with self._lock:
            self._cleanup_locked()
            self._sessions[sid] = session
        return session

    def get(self, session_id: str) -> Optional[SessionData]:
        with self._lock:
            self._cleanup_locked()
            session = self._sessions.get(session_id)
            if session:
                session.last_activity = time.monotonic()
            return session

    def delete(self, session_id: str) -> bool:
        with self._lock:
            return self._sessions.pop(session_id, None) is not None

    def count(self) -> int:
        with self._lock:
            self._cleanup_locked()
            return len(self._sessions)
