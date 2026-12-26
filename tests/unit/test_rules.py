from __future__ import annotations

from datetime import datetime, timezone

import pytest

from edition.exceptions import ValidationError
from edition.rules import (
    auction_bounds,
    auto_pay_flags,
    default_title,
    is_airdrop,
    kaia_to_peb,
    parse_price,
    pay_flags,
    require_edition,
    sale_window,
    sell_type,
    transfer_agreement,
)


@pytest.mark.unit
@pytest.mark.parametrize("kind", ["eth", "auction", "ETH"])
def test_allowed_editions(kind: str) -> None:
    assert require_edition(kind) in {"eth", "auction"}


@pytest.mark.unit
def test_btc_rejected() -> None:
    with pytest.raises(ValidationError, match="btc"):
        require_edition("btc")


@pytest.mark.unit
def test_unknown_edition_rejected() -> None:
    with pytest.raises(ValidationError):
        require_edition("sol")


@pytest.mark.unit
@pytest.mark.parametrize(
    ("coin", "krw", "expected"),
    [
        (None, None, (0, 0)),
        ("1", None, (1, 0)),
        (None, "1000", (0, 1000)),
        ("2", "500", (2, 500)),
    ],
)
def test_parse_price(coin: object, krw: object, expected: tuple[int, int]) -> None:
    assert parse_price(coin, krw) == expected


@pytest.mark.unit
def test_negative_price() -> None:
    with pytest.raises(ValidationError):
        parse_price(-1, 0)


@pytest.mark.unit
def test_airdrop_when_prices_missing() -> None:
    assert is_airdrop("eth", 0, 0) is True
    assert is_airdrop("eth", 1, 0) is False
    assert is_airdrop("auction", 0, 0) is False


@pytest.mark.unit
def test_sell_type_and_agreement() -> None:
    assert sell_type("auction") == 1
    assert sell_type("eth") == 2
    assert transfer_agreement("eth", 0, 0) == "contract_v2_airdrop"
    assert transfer_agreement("eth", 1, 0) == "contract_v2_integrated_primary_market"


@pytest.mark.unit
def test_auto_pay_coin_only() -> None:
    flags = auto_pay_flags(1, 0, "eth")
    assert flags["allowPaymentCoin"] == 1
    assert flags["allowPaymentBankTransfer"] == 0


@pytest.mark.unit
def test_auto_pay_krw_only() -> None:
    flags = auto_pay_flags(0, 1000, "eth")
    assert flags["allowPaymentCoin"] == 0
    assert flags["allowPaymentBankTransfer"] == 1
    assert flags["allowPaymentMobile"] == 1


@pytest.mark.unit
def test_auto_pay_both() -> None:
    flags = auto_pay_flags(1, 1000, "eth")
    assert flags["allowPaymentCoin"] == 1
    assert flags["allowPaymentMobile"] == 1


@pytest.mark.unit
@pytest.mark.parametrize("method", ["coinmobile", "coinbank", "mobile", "bank"])
def test_explicit_pay_methods(method: str) -> None:
    coin = 1 if method.startswith("coin") else 0
    krw = 1000 if method in {"mobile", "bank", "coinmobile", "coinbank"} else 0
    flags = pay_flags(method, coin, krw, "eth")
    assert flags["allowPaymentCard"] == 0


@pytest.mark.unit
def test_invalid_pay_method() -> None:
    with pytest.raises(ValidationError):
        pay_flags("card", 1, 1000, "eth")


@pytest.mark.unit
def test_coin_method_requires_price() -> None:
    with pytest.raises(ValidationError):
        pay_flags("coinbank", 0, 1000, "eth")


@pytest.mark.unit
def test_bank_requires_krw() -> None:
    with pytest.raises(ValidationError):
        pay_flags("bank", 0, 0, "eth")


@pytest.mark.unit
def test_sale_window_future() -> None:
    now = datetime(2026, 1, 2, 3, 4, 5, tzinfo=timezone.utc)
    window = sale_window("2026-12-25", now)
    assert window["startAt"].startswith("2026-12-25")
    assert window["endAt"].startswith("2026-12-26")


@pytest.mark.unit
def test_default_title() -> None:
    window = {"startAt": "a", "endAt": "b"}
    assert default_title("eth", window, None).startswith("[eth]")
    assert default_title("eth", window, "Custom") == "Custom"


@pytest.mark.unit
def test_kaia_to_peb_and_auction_bounds() -> None:
    assert kaia_to_peb(1) == 10**18
    assert auction_bounds(None, None) == (1, 100000)
    with pytest.raises(ValidationError):
        auction_bounds(10, 1)
