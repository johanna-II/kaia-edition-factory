from __future__ import annotations

from pathlib import Path

import pytest

from edition.airdrop import claim_urls, write_qr_pair
from edition.exceptions import ValidationError
from edition.metadata import build_metadata
from edition.redact import redact


@pytest.mark.unit
def test_metadata_airdrop_video_offline_intalk() -> None:
    meta = build_metadata(
        {"edition": "eth", "totalSupply": 4, "title": "Video"},
        {"video": True, "offline": True, "intalk": True},
    )
    assert meta["airdrop"] is True
    assert meta["isOffline"] == 1
    assert meta["intalkOnly"] is True
    assert "mainVideo" in meta
    assert meta["mainImage"]["uri"].startswith("/fixtures/")


@pytest.mark.unit
def test_optional_fields_and_quantity() -> None:
    meta = build_metadata(
        {
            "edition": "eth",
            "totalSupply": 20,
            "coin": 1,
            "krw": 1000,
            "quantityPerUser": 10,
            "accessCode": 111111,
            "partnerID": 19,
            "groupID": 999,
            "pay": "coinbank",
            "id": 201,
        },
        {},
    )
    assert meta["quantityPerUser"] == 10
    assert meta["accessCode"] == 111111
    assert meta["allowPaymentBankTransfer"] == 1
    assert meta["allowPaymentMobile"] == 0
    assert meta["authorID"] == 201


@pytest.mark.unit
def test_auction_metadata() -> None:
    meta = build_metadata({"edition": "auction"}, {})
    assert meta["sellType"] == 1
    assert meta["auctionStartPrice"] == 1
    assert meta["auctionMaxPrice"] == 100000


@pytest.mark.unit
def test_btc_metadata_rejected() -> None:
    with pytest.raises(ValidationError):
        build_metadata({"edition": "btc"}, {})


@pytest.mark.unit
def test_claim_urls_keep_http_scheme() -> None:
    urls = claim_urls("https://example.test", 9, intalk_only=True)
    assert urls["ios"].startswith("https://")
    assert urls["aos"].startswith("https://")
    assert "intalk_only=true" in urls["ios"]
    local = claim_urls("http://127.0.0.1:3000", 3)
    assert local["aos"].startswith("http://")


@pytest.mark.unit
def test_qr_written(tmp_path: Path) -> None:
    urls = claim_urls("http://127.0.0.1:3000", 3)
    written = write_qr_pair(urls, 3, tmp_path)
    assert Path(written["ios"]).exists()
    assert Path(written["aos"]).exists()


@pytest.mark.unit
def test_redact_key_and_bearer() -> None:
    text = redact("key 0x" + "ab" * 32 + " Bearer secret-token")
    assert "ab" * 32 not in text
    assert "secret-token" not in text
