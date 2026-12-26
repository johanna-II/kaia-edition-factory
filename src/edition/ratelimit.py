"""Simple token-bucket style limiter for bulk minting."""

from __future__ import annotations

import time

from edition.config import RATE_LIMIT_PER_SEC
from edition.exceptions import RateLimitError


class RateLimiter:
    def __init__(self, per_sec: int = RATE_LIMIT_PER_SEC) -> None:
        self.per_sec = per_sec
        self.stamps: list[float] = []

    def check(self) -> None:
        now = time.monotonic()
        self.stamps = [stamp for stamp in self.stamps if now - stamp < 1]
        if len(self.stamps) >= self.per_sec:
            raise RateLimitError("mint rate limit exceeded")
        self.stamps.append(now)
