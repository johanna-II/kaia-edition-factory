from __future__ import annotations

import pytest

from edition.bulk import bulk_limit, run_bulk
from edition.exceptions import IdempotencyConflict, RateLimitError, ValidationError
from edition.idempotency import IdempotencyStore
from edition.payments import PaymentBook
from edition.ratelimit import RateLimiter


@pytest.mark.unit
def test_offchain_order_lifecycle() -> None:
    book = PaymentBook()
    order = book.create(1, "0xabc", "bank", 1000)
    assert order.status == "pending_offchain"
    book.confirm(order.order_id)
    book.mark_minted(order.order_id)
    assert book.get(order.order_id).status == "minted"


@pytest.mark.unit
def test_mint_requires_paid() -> None:
    book = PaymentBook()
    order = book.create(1, "0xabc", "mobile", 500)
    with pytest.raises(ValidationError):
        book.mark_minted(order.order_id)


@pytest.mark.unit
def test_invalid_offchain_method() -> None:
    with pytest.raises(ValidationError):
        PaymentBook().create(1, "0xabc", "coin", 1000)


@pytest.mark.unit
def test_bulk_limits() -> None:
    assert bulk_limit("mock", None) == 5
    assert bulk_limit("live", 20) == 20
    with pytest.raises(ValidationError):
        bulk_limit("mock", 6)
    with pytest.raises(ValidationError):
        bulk_limit("live", 21)


@pytest.mark.unit
def test_idempotent_replay() -> None:
    store = IdempotencyStore()
    calls = {"n": 0}

    def mint_one(index: int) -> dict[str, int]:
        calls["n"] += 1
        return {"index": index}

    payload = {"editionId": 1, "count": 2}
    first = run_bulk(
        mode="mock",
        count=2,
        idempotency_key="k",
        payload=payload,
        mint_one=mint_one,
        store=store,
    )
    second = run_bulk(
        mode="mock",
        count=2,
        idempotency_key="k",
        payload=payload,
        mint_one=mint_one,
        store=store,
    )
    assert first["idempotent"] is False
    assert second["idempotent"] is True
    assert calls["n"] == 2


@pytest.mark.unit
def test_idempotency_conflict() -> None:
    store = IdempotencyStore()
    store.store("k", {"a": 1}, {"ok": True})
    with pytest.raises(IdempotencyConflict):
        store.lookup("k", {"a": 2})


@pytest.mark.unit
def test_rate_limiter() -> None:
    limiter = RateLimiter(per_sec=1)
    limiter.check()
    with pytest.raises(RateLimitError):
        limiter.check()
