"""Domain errors."""

from __future__ import annotations


class EditionError(Exception):
    """Base error for edition operations."""


class ValidationError(EditionError):
    """Input failed a business rule."""


class MainnetBlockedError(EditionError):
    """A request targeted Kaia mainnet."""


class ChainIdError(EditionError):
    """RPC chain id is not Kairos or mock."""


class RateLimitError(EditionError):
    """Caller exceeded the mint rate limit."""


class IdempotencyConflict(EditionError):
    """The same idempotency key was reused with a different payload."""
