"""Bulk mint orchestration with rate limit and idempotency."""

from __future__ import annotations

from typing import Any, Callable

from edition.config import BULK_DEFAULT_LIMIT, BULK_LIVE_MAX
from edition.exceptions import ValidationError
from edition.idempotency import IdempotencyStore
from edition.ratelimit import RateLimiter


def bulk_limit(mode: str, requested: int | None) -> int:
    limit = BULK_LIVE_MAX if mode == "live" else BULK_DEFAULT_LIMIT
    count = BULK_DEFAULT_LIMIT if requested is None else requested
    if count < 1:
        raise ValidationError("bulk count must be at least 1")
    if count > limit:
        raise ValidationError(f"bulk count {count} exceeds {mode} maximum {limit}")
    return count


def run_bulk(
    *,
    mode: str,
    count: int | None,
    idempotency_key: str,
    payload: dict[str, Any],
    mint_one: Callable[[int], dict[str, Any]],
    store: IdempotencyStore,
    limiter: RateLimiter | None = None,
) -> dict[str, Any]:
    existing = store.lookup(idempotency_key, payload)
    if existing is not None:
        return {**existing, "idempotent": True}
    total = bulk_limit(mode, count)
    bucket = limiter or RateLimiter()
    items: list[dict[str, Any]] = []
    for index in range(total):
        bucket.check()
        items.append(mint_one(index))
    result = {"count": total, "items": items, "idempotent": False}
    store.store(idempotency_key, payload, result)
    return result
