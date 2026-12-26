from __future__ import annotations

from typing import Any

import pytest
from create_combo import (
    NEGATIVE_CASES,
    cli_params,
    expand_price_mode,
    generate_cli_cases,
)

from edition.client import EditionClient
from edition.exceptions import ValidationError
from edition.metadata import build_metadata
from edition.rules import pay_flags

CLI_CASES = generate_cli_cases()


def _assert_metadata(meta: dict[str, Any], row: dict[str, Any]) -> None:
    params, flags = cli_params(row)
    coin, krw, pay = expand_price_mode(str(row["price_mode"]))
    kind = str(row["edition"])
    assert meta["edition"] == kind
    assert meta["fixedTotalSupply"] == int(row["totalSupply"])
    assert meta["quantityPerUser"] == int(row["quantityPerUser"])
    assert meta["fixedPriceCOIN"] == coin
    assert meta["fixedPriceWON"] == krw
    assert meta["isOffline"] == (1 if flags["offline"] else 0)
    assert meta["intalkOnly"] is bool(flags["intalk"])
    if flags["video"]:
        assert "mainVideo" in meta
    else:
        assert "mainVideo" not in meta
    if row["title"]:
        assert meta["title"] == row["title"]
    else:
        assert meta["title"].startswith("[auction]" if kind == "auction" else "[eth]")
    if row["future"]:
        assert str(meta["startAt"]).startswith(str(row["future"]))
    if row["accessCode"] is None:
        assert "accessCode" not in meta
    else:
        assert meta["accessCode"] == row["accessCode"]
    if row["partnerID"] is None:
        assert "partnerID" not in meta
    else:
        assert meta["partnerID"] == row["partnerID"]
    if row["groupID"] is None:
        assert "groupID" not in meta
    else:
        assert meta["groupID"] == row["groupID"]
    assert meta["authorID"] == (row["authorId"] or 100)
    expected_flags = pay_flags(pay, coin, krw, kind)
    for key, value in expected_flags.items():
        assert meta[key] == value
    airdrop = kind != "auction" and coin == 0 and krw == 0
    assert meta["airdrop"] is airdrop
    if kind == "auction":
        assert meta["sellType"] == 1
        assert meta["auctionStartPrice"] == row["auctionStartPrice"]
        assert meta["auctionMaxPrice"] == row["auctionMaxPrice"]
        assert meta["auctionMaxPrice"] >= meta["auctionStartPrice"]
    else:
        assert meta["sellType"] == 2
        assert meta["auctionStartPrice"] == 1
        assert meta["auctionMaxPrice"] == 100000
    assert params["edition"] == kind


def _assert_chain(client: EditionClient, edition_id: int, meta: dict[str, Any]) -> None:
    rpc = client.in_process
    assert rpc is not None
    record = rpc.state.editions[edition_id]
    assert record.max_supply == meta["fixedTotalSupply"]
    assert record.quantity_per_user == meta["quantityPerUser"]
    assert record.price_kaia == int(meta["fixedPriceCOIN"]) * 10**18
    assert record.price_krw == int(meta["fixedPriceWON"])
    coin_pay = int(meta.get("allowPaymentCoin") or 0) == 1
    offchain = int(meta.get("allowPaymentBankTransfer") or 0) == 1 or int(
        meta.get("allowPaymentMobile") or 0
    ) == 1
    if record.airdrop:
        assert record.coin_pay is False
        assert record.offchain_pay is False
    else:
        assert record.coin_pay is coin_pay
        assert record.offchain_pay is offchain
    assert client.remaining(edition_id) == meta["fixedTotalSupply"]
    assert record.uri == "/fixtures/metadata/edition.json"


@pytest.mark.integration
@pytest.mark.parametrize("case", CLI_CASES, ids=[case.case_id for case in CLI_CASES])
def test_combo_create_persists_mock_edition(case: Any) -> None:
    params, flags = cli_params(case.values)
    meta = build_metadata(params, flags)
    _assert_metadata(meta, case.values)
    client = EditionClient("mock")
    edition_id = client.create_edition(meta, "/fixtures/metadata/edition.json")
    assert edition_id >= 1
    _assert_chain(client, edition_id, meta)


@pytest.mark.integration
@pytest.mark.parametrize("item", NEGATIVE_CASES, ids=[item["id"] for item in NEGATIVE_CASES])
def test_combo_create_rejects_invalid(item: dict[str, Any]) -> None:
    with pytest.raises(ValidationError, match=item["match"]):
        build_metadata(item["params"], {})
