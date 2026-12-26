from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import pytest
from create_combo import generate_web_cases, web_payload

WEB_CASES = generate_web_cases()
FACTORY_URL = os.environ.get("KAIA_WEB_FACTORY_URL", "http://127.0.0.1:3460/api/factory")
CATALOG_PATH = Path(__file__).resolve().parents[2] / "web" / ".mock-chain" / "web-factory.json"


def _factory_available() -> bool:
    try:
        with urlopen(FACTORY_URL, timeout=2) as response:
            return response.status == 200
    except (URLError, TimeoutError, OSError):
        return False


def _post(payload: dict[str, Any]) -> dict[str, Any]:
    request = Request(
        FACTORY_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(request, timeout=15) as response:
        body = json.loads(response.read().decode("utf-8"))
    if not isinstance(body, dict):
        raise AssertionError("factory response must be an object")
    return body


@pytest.fixture(scope="module")
def live_factory() -> str:
    if not _factory_available():
        pytest.skip("local web factory is not running")
    original = CATALOG_PATH.read_text(encoding="utf-8") if CATALOG_PATH.exists() else None
    yield FACTORY_URL
    if original is None:
        if CATALOG_PATH.exists():
            CATALOG_PATH.unlink()
    else:
        CATALOG_PATH.write_text(original, encoding="utf-8")


@pytest.mark.integration
@pytest.mark.parametrize("case", WEB_CASES, ids=[case.case_id for case in WEB_CASES])
def test_web_create_combo(case: Any, live_factory: str) -> None:
    payload = web_payload(case.values)
    body = _post(payload)
    assert body.get("ok") is True
    edition = body["edition"]
    assert edition["kind"] == payload["kind"]
    assert edition["title"] == payload["title"]
    assert edition["totalSupply"] == payload["totalSupply"]
    assert edition["quantityPerUser"] == payload["quantityPerUser"]
    assert edition["coin"] == payload["coin"]
    assert edition["krw"] == payload["krw"]
    assert edition["video"] is payload["video"]
    assert edition["offline"] is payload["offline"]
    assert edition["intalk"] is payload["intalk"]
    assert edition["pay"] == payload["pay"]
    assert edition["auctionStartPrice"] == payload["auctionStartPrice"]
    assert edition["auctionMaxPrice"] == payload["auctionMaxPrice"]
    airdrop = payload["kind"] != "auction" and payload["coin"] == 0 and payload["krw"] == 0
    assert edition["airdrop"] is airdrop
    if payload["video"]:
        assert edition["uri"].endswith("video.json")
    else:
        assert edition["uri"].endswith("image.json")
    snapshot = body["snapshot"]
    stored = next(item for item in snapshot["editions"] if item["id"] == edition["id"])
    assert stored["remaining"] == payload["totalSupply"]
    assert stored["title"] == payload["title"]


@pytest.mark.integration
@pytest.mark.parametrize(
    ("payload", "match"),
    [
        ({"kind": "btc", "title": "bad"}, "btc"),
        ({"kind": "eth", "coin": 0, "krw": 1000, "pay": "coinmobile"}, "KAIA"),
        ({"kind": "eth", "coin": 1, "krw": 0, "pay": "bank"}, "KRW"),
        ({"kind": "eth", "coin": -1}, "negative"),
        ({"kind": "auction", "auctionStartPrice": 9, "auctionMaxPrice": 2}, "auctionMaxPrice"),
        ({"kind": "eth", "pay": "card", "coin": 1, "krw": 1000}, "pay must be"),
    ],
)
def test_web_create_rejects_invalid(
    payload: dict[str, Any], match: str, live_factory: str
) -> None:
    body = {
        "action": "create",
        "title": "invalid",
        "totalSupply": 1,
        "quantityPerUser": 1,
        "coin": 0,
        "krw": 0,
        "video": False,
        "offline": False,
        "intalk": False,
        "pay": "",
        "auctionStartPrice": 1,
        "auctionMaxPrice": 100000,
        **payload,
    }
    request = Request(
        FACTORY_URL,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urlopen(request, timeout=10) as response:
            result = json.loads(response.read().decode("utf-8"))
            raise AssertionError(f"expected rejection, got {result}")
    except HTTPError as exc:
        text = exc.read().decode("utf-8")
        assert match.lower() in text.lower()
