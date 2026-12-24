"""Session-scoped conversation memory management."""

from typing import Dict, List
from app.models.schemas import MemoryUpdates


def _append_unique(target: List[str], items: List[str], limit: int = 12) -> None:
    existing_lower = {x.lower() for x in target}
    for raw in items:
        clean = raw.strip()
        if not clean or len(clean) > 120:
            continue
        low = clean.lower()
        if low not in existing_lower:
            target.append(clean)
            existing_lower.add(low)
    if len(target) > limit:
        del target[:-limit]


def apply_memory_updates(state: Dict[str, object], updates: MemoryUpdates) -> None:
    """Safely merge structured memory updates into a single session's state."""
    if updates.student_name:
        candidate = updates.student_name.strip().split()[0][:32]
        # Only accept realistic alphabetic fictional first names
        if candidate.isalpha() and candidate.lower() not in {"margaret", "nurse", "carer", "student", "assistant"}:
            state["student_name"] = candidate.capitalize()

    disclosed: List[str] = state["disclosed_concerns"]  # type: ignore[assignment]
    _append_unique(disclosed, updates.new_concerns, limit=8)

    promises: List[str] = state["student_promises"]  # type: ignore[assignment]
    _append_unique(promises, updates.student_promises, limit=12)

    preferences: List[str] = state["preferences"]  # type: ignore[assignment]
    _append_unique(preferences, updates.preferences, limit=10)

    if updates.new_refusal:
        state["prior_refusals"] = int(state.get("prior_refusals", 0)) + 1


def build_compact_summary(state: Dict[str, object], history: List[Dict[str, str]]) -> str:
    """Compact summary keeping long sessions coherent without unbounded prompt growth."""
    parts: List[str] = []
    if state.get("student_name"):
        parts.append(f"Student introduced themselves as {state['student_name']}.")
    if state.get("disclosed_concerns"):
        parts.append("Margaret shared concerns: " + "; ".join(state["disclosed_concerns"]) + ".")  # type: ignore[arg-type]
    if state.get("student_promises"):
        parts.append("Student offered/promised: " + "; ".join(state["student_promises"]) + ".")  # type: ignore[arg-type]
    if state.get("preferences"):
        parts.append("Margaret's stated preferences: " + "; ".join(state["preferences"]) + ".")  # type: ignore[arg-type]
    if int(state.get("prior_refusals", 0)) > 0:
        parts.append(f"Margaret has declined {state['prior_refusals']} time(s) earlier.")
    if int(state.get("negative_turns_count", 0)) > 0:
        parts.append("There was earlier tension when the student sounded rushed or forceful.")
    if state.get("apology_seen"):
        parts.append("The student later apologised for rushing.")

    # When conversations run long, include a brief digest of older turns outside the recent window
    if len(history) > 14:
        older = history[:-14]
        student_snippets = [
            m["text"][:80] for m in older if m["role"] == "student"
        ][-3:]
        if student_snippets:
            parts.append("Earlier student topics: " + " | ".join(student_snippets))

    return " ".join(parts)
