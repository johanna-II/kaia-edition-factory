"""Log helpers that strip secrets."""

from __future__ import annotations

import re

_KEY_RE = re.compile(r"(0x)?[0-9a-fA-F]{64}")
_BEARER_RE = re.compile(r"Bearer\s+\S+", re.IGNORECASE)


def redact(text: str) -> str:
    """Mask private-key-shaped hex and bearer tokens."""
    masked = _BEARER_RE.sub("Bearer ***", text)
    return _KEY_RE.sub("***", masked)
