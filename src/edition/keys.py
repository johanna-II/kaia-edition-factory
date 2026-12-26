"""Operator keys come from the environment only."""

from __future__ import annotations

import os

from edition.exceptions import ValidationError
from edition.redact import redact


def operator_key() -> str:
    key = os.environ.get("KAIA_OPERATOR_KEY") or os.environ.get("KAIA_PRIVATE_KEY")
    if not key:
        raise ValidationError("KAIA_OPERATOR_KEY or KAIA_PRIVATE_KEY is required for live operator actions")
    cleaned = key.strip()
    if not cleaned.startswith("0x"):
        cleaned = "0x" + cleaned
    if len(cleaned) != 66:
        raise ValidationError("operator key format is invalid")
    return cleaned


def mask_key_presence() -> str:
    present = bool(os.environ.get("KAIA_OPERATOR_KEY") or os.environ.get("KAIA_PRIVATE_KEY"))
    return redact("operator_key_present=" + str(present))
