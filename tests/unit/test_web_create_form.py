from __future__ import annotations

from pathlib import Path

import pytest
from create_combo import WEB_FACTORS, generate_web_cases, web_payload

ROOT = Path(__file__).resolve().parents[2]
PAGE = (ROOT / "web" / "src" / "app" / "page.tsx").read_text(encoding="utf-8")
ROUTE = (ROOT / "web" / "src" / "app" / "api" / "factory" / "route.ts").read_text(encoding="utf-8")

FORM_FIELDS = (
    "kind",
    "title",
    "totalSupply",
    "quantityPerUser",
    "coin",
    "krw",
    "pay",
    "video",
    "offline",
    "intalk",
    "auctionStartPrice",
    "auctionMaxPrice",
)


@pytest.mark.unit
def test_web_form_and_api_expose_create_fields() -> None:
    for field in FORM_FIELDS:
        assert field in PAGE
        assert field in ROUTE
    for method in ("coinmobile", "coinbank", "mobile", "bank"):
        assert method in PAGE
    assert 'value="eth"' in PAGE
    assert 'value="auction"' in PAGE


@pytest.mark.unit
def test_web_cases_cover_form_factors() -> None:
    cases = generate_web_cases()
    payloads = [web_payload(case.values) for case in cases]
    assert len(payloads) == 241
    for name, levels in WEB_FACTORS.items():
        if name == "price_mode":
            continue
        seen = {case.values[name] for case in cases}
        assert set(levels) <= seen
    pays = {payload["pay"] for payload in payloads}
    assert {"", "coinmobile", "coinbank", "mobile", "bank"} <= pays
    kinds = {payload["kind"] for payload in payloads}
    assert kinds == {"eth", "auction"}
