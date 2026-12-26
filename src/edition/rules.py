"""Edition rules. `edition=btc` is rejected."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from edition.config import ALLOWED_EDITIONS, ALLOWED_PAY_METHODS, REJECTED_EDITIONS
from edition.exceptions import ValidationError

PaymentFlags = dict[str, int]


def require_edition(kind: str | None) -> str:
    value = (kind or "eth").strip().lower()
    if value in REJECTED_EDITIONS:
        raise ValidationError("edition=btc is not supported")
    if value not in ALLOWED_EDITIONS:
        raise ValidationError("edition must be eth or auction")
    return value


def parse_price(coin: Any, krw: Any) -> tuple[int, int]:
    coin_value = 0 if coin in (None, "", False) else int(coin)
    krw_value = 0 if krw in (None, "", False) else int(krw)
    if coin_value < 0 or krw_value < 0:
        raise ValidationError("prices cannot be negative")
    return coin_value, krw_value


def is_airdrop(kind: str, coin: int, krw: int) -> bool:
    return kind != "auction" and coin == 0 and krw == 0


def sell_type(kind: str) -> int:
    return 1 if kind == "auction" else 2


def transfer_agreement(kind: str, coin: int, krw: int) -> str:
    if is_airdrop(kind, coin, krw):
        return "contract_v2_airdrop"
    return "contract_v2_integrated_primary_market"


def auto_pay_flags(coin: int, krw: int, kind: str) -> PaymentFlags:
    if kind == "auction" or is_airdrop(kind, coin, krw):
        return {
            "allowPaymentCard": 0,
            "allowPaymentBankTransfer": 0,
            "allowPaymentCoin": 0,
            "allowPaymentMobile": 0,
        }
    if coin > 0 and krw == 0:
        return {
            "allowPaymentCard": 0,
            "allowPaymentBankTransfer": 0,
            "allowPaymentCoin": 1,
            "allowPaymentMobile": 0,
        }
    if coin == 0 and krw > 0:
        return {
            "allowPaymentCard": 0,
            "allowPaymentBankTransfer": 1,
            "allowPaymentCoin": 0,
            "allowPaymentMobile": 1,
        }
    return {
        "allowPaymentCard": 0,
        "allowPaymentBankTransfer": 1,
        "allowPaymentCoin": 1,
        "allowPaymentMobile": 1,
    }


def pay_flags(method: str | None, coin: int, krw: int, kind: str) -> PaymentFlags:
    if not method:
        return auto_pay_flags(coin, krw, kind)
    key = method.strip().lower()
    if key not in ALLOWED_PAY_METHODS:
        raise ValidationError("pay must be coinmobile, coinbank, mobile, or bank")
    mapping: dict[str, PaymentFlags] = {
        "coinmobile": {
            "allowPaymentCard": 0,
            "allowPaymentBankTransfer": 0,
            "allowPaymentCoin": 1,
            "allowPaymentMobile": 1,
        },
        "coinbank": {
            "allowPaymentCard": 0,
            "allowPaymentBankTransfer": 1,
            "allowPaymentCoin": 1,
            "allowPaymentMobile": 0,
        },
        "mobile": {
            "allowPaymentCard": 0,
            "allowPaymentBankTransfer": 0,
            "allowPaymentCoin": 0,
            "allowPaymentMobile": 1,
        },
        "bank": {
            "allowPaymentCard": 0,
            "allowPaymentBankTransfer": 1,
            "allowPaymentCoin": 0,
            "allowPaymentMobile": 0,
        },
    }
    flags = mapping[key]
    if flags["allowPaymentCoin"] and coin <= 0:
        raise ValidationError("coin payment requires a KAIA price")
    if (flags["allowPaymentBankTransfer"] or flags["allowPaymentMobile"]) and krw <= 0:
        raise ValidationError("bank or mobile payment requires a KRW price")
    return flags


def sale_window(future: str | None, now: datetime | None = None) -> dict[str, str]:
    current = now or datetime.now(timezone.utc)
    if future:
        year, month, day = (int(part) for part in future.split("-"))
        start = datetime(
            year,
            month,
            day,
            current.hour,
            current.minute,
            current.second,
            tzinfo=timezone.utc,
        )
    else:
        start = current
    end = start + timedelta(days=1)
    deadline = end + timedelta(hours=1)
    fmt = "%Y-%m-%d %H:%M:%S"
    return {
        "openAt": start.strftime(fmt),
        "startAt": start.strftime(fmt),
        "endAt": end.strftime(fmt),
        "deadline": deadline.strftime(fmt),
    }


def default_title(kind: str, window: dict[str, str], title: str | None) -> str:
    if title:
        return title
    tag = "[auction]" if kind == "auction" else "[eth]"
    return f"{tag} {window['startAt']} {window['endAt']}"


def kaia_to_peb(coin: int) -> int:
    """CLI `coin` is whole KAIA. Store peb (10^18) for the chain."""
    return coin * 10**18


def auction_bounds(start: Any, maximum: Any) -> tuple[int, int]:
    start_price = 1 if start in (None, "") else int(start)
    max_price = 100000 if maximum in (None, "") else int(maximum)
    if start_price <= 0 or max_price <= 0:
        raise ValidationError("auction prices must be positive")
    if max_price < start_price:
        raise ValidationError("auctionMaxPrice must be >= auctionStartPrice")
    return start_price, max_price
