"""Text helpers for speech hygiene and quote verification."""

import re


def clean_spoken_text(text: str) -> str:
    """Ensure TTS only receives natural spoken dialogue (no stage directions, markdown, or JSON)."""
    if not text:
        return ""
    cleaned = text.strip()
    # Strip bracketed or asterisk stage directions like [sighs] or *pauses*
    cleaned = re.sub(r"\*[^*]{1,80}\*", "", cleaned)
    cleaned = re.sub(r"\[[^\]]{1,80}\]", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def normalize_for_match(text: str) -> str:
    return re.sub(r"[^a-z0-9\s]", "", text.lower()).strip()


def quote_exists_in_student_turns(quote: str | None, student_messages: list[str]) -> bool:
    """Verify a cited feedback quote actually appears in the student's transcript."""
    if not quote:
        return False
    norm_quote = normalize_for_match(quote)
    if len(norm_quote) < 4:
        return False
    for msg in student_messages:
        if norm_quote in normalize_for_match(msg):
            return True
    return False
