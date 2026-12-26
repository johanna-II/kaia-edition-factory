"""Edition metadata from local fixtures. No third-party image APIs."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from edition.rules import (
    auction_bounds,
    default_title,
    is_airdrop,
    parse_price,
    pay_flags,
    require_edition,
    sale_window,
    sell_type,
    transfer_agreement,
)

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = ROOT / "fixtures"


def _read_json(path: Path) -> dict[str, Any]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"{path} must contain an object")
    return data


def load_static() -> dict[str, Any]:
    return _read_json(FIXTURES / "metadata" / "static.json")


def image_meta(video: bool) -> dict[str, Any]:
    image = _read_json(FIXTURES / "metadata" / "image.json")
    payload: dict[str, Any] = {
        "mainImage": image["mainImage"],
        "mainImageHiRes": image["mainImageHiRes"],
        "bannerImage": image["bannerImage"],
    }
    if video:
        clip = _read_json(FIXTURES / "metadata" / "video.json")
        payload["mainVideo"] = clip["mainVideo"]
        payload["mainVideoHiRes"] = clip["mainVideoHiRes"]
    return payload


def build_metadata(params: dict[str, Any], flags: dict[str, bool]) -> dict[str, Any]:
    kind = require_edition(params.get("edition"))
    coin, krw = parse_price(params.get("coin"), params.get("krw"))
    window = sale_window(params.get("future"))
    title = default_title(kind, window, params.get("title"))
    static = load_static()
    meta = dict(static)
    meta.update(
        {
            "edition": kind,
            "sellType": sell_type(kind),
            "title": title,
            "titleEn": title,
            "fixedPriceCOIN": coin,
            "fixedPriceWON": krw,
            "fixedPrice": json.dumps({"coin": coin, "krw": krw}, separators=(",", ":")),
            "fixedTotalSupply": int(params.get("totalSupply") or 1),
            "quantityPerUser": int(params.get("quantityPerUser") or 1),
            "transferAgreementVersion": transfer_agreement(kind, coin, krw),
            "airdrop": is_airdrop(kind, coin, krw),
            "isOffline": 1 if flags.get("offline") else 0,
            "intalkOnly": bool(flags.get("intalk")),
            "authorID": int(params.get("id") or 100),
            **window,
            **pay_flags(params.get("pay"), coin, krw, kind),
            **image_meta(bool(flags.get("video"))),
        }
    )
    for optional in ("accessCode", "partnerID", "groupID"):
        if params.get(optional) not in (None, ""):
            meta[optional] = int(params[optional])
    if kind == "auction":
        start_raw = params.get("auctionStartPrice")
        max_raw = params.get("auctionMaxPrice")
        start_price, max_price = auction_bounds(
            static.get("auctionStartPrice") if start_raw in (None, "") else start_raw,
            static.get("auctionMaxPrice") if max_raw in (None, "") else max_raw,
        )
        meta["auctionStartPrice"] = start_price
        meta["auctionMaxPrice"] = max_price
    return meta


def token_uri_for(edition_id: int) -> str:
    return f"/fixtures/metadata/edition-{edition_id}.json"
