"""README mock end-to-end: single edition flows and bulk mint."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from edition.airdrop import claim_urls, write_qr_pair
from edition.bulk import run_bulk
from edition.client import MOCK_BIDDER, MOCK_BUYER, MOCK_OPERATOR, EditionClient
from edition.idempotency import IdempotencyStore
from edition.metadata import build_metadata
from edition.payments import PaymentBook
from edition.rules import auction_bounds, kaia_to_peb

ROOT = Path(__file__).resolve().parents[2]


def run_mock_demo(base_url: str = "http://127.0.0.1:3000") -> dict[str, Any]:
    client = EditionClient(mode="mock")
    report: dict[str, Any] = {"mode": "mock", "chainId": client.chain_id(), "steps": []}

    coin_meta = build_metadata(
        {
            "edition": "eth",
            "totalSupply": 20,
            "coin": 1,
            "title": "Create test",
            "quantityPerUser": 10,
        },
        {},
    )
    coin_id = client.create_edition(coin_meta, "/fixtures/metadata/coin.json")
    token = client.buy(coin_id, MOCK_BUYER, kaia_to_peb(1))
    report["steps"].append(
        {
            "name": "single-buy",
            "editionId": coin_id,
            "tokenId": token,
            "owner": client.owner_of(token),
            "uri": client.token_uri(token),
        }
    )

    drop_meta = build_metadata(
        {"edition": "eth", "totalSupply": 5, "title": "airdrop"},
        {"video": True, "offline": True, "intalk": True},
    )
    drop_id = client.create_edition(drop_meta, "/fixtures/metadata/airdrop.json")
    urls = claim_urls(base_url, drop_id, intalk_only=True)
    qr = write_qr_pair(urls, drop_id, ROOT / "QR")
    claimed = client.claim(drop_id, MOCK_BUYER)
    report["steps"].append(
        {
            "name": "airdrop-claim",
            "editionId": drop_id,
            "tokenId": claimed,
            "qr": qr,
            "urls": urls,
            "video": "mainVideo" in drop_meta,
        }
    )

    krw_meta = build_metadata(
        {"edition": "eth", "totalSupply": 3, "krw": 1000, "pay": "bank", "title": "krw"},
        {},
    )
    krw_id = client.create_edition(krw_meta, "/fixtures/metadata/krw.json")
    book = PaymentBook()
    order = book.create(krw_id, MOCK_BUYER, "bank", 1000)
    book.confirm(order.order_id)
    paid_token = client.mint_paid(krw_id, MOCK_BUYER, order.payment_ref)
    book.mark_minted(order.order_id)
    report["steps"].append(
        {
            "name": "offchain-krw",
            "editionId": krw_id,
            "order": order.order_id,
            "status": book.get(order.order_id).status,
            "tokenId": paid_token,
        }
    )

    auction_meta = build_metadata({"edition": "auction", "coin": 1, "totalSupply": 1}, {})
    auction_edition = client.create_edition(auction_meta, "/fixtures/metadata/auction.json")
    auction_token = client.operator_mint(auction_edition, MOCK_BUYER)
    start_price, max_price = auction_bounds(
        auction_meta.get("auctionStartPrice"), auction_meta.get("auctionMaxPrice")
    )
    end_at = client.now() + 60
    auction_id = client.create_auction(
        MOCK_BUYER, auction_token, kaia_to_peb(start_price), kaia_to_peb(max_price), end_at
    )
    client.bid(auction_id, MOCK_BIDDER, kaia_to_peb(start_price))
    client.set_time(end_at + 1)
    client.settle(auction_id)
    report["steps"].append(
        {
            "name": "auction-settle",
            "auctionId": auction_id,
            "winner": client.owner_of(auction_token),
        }
    )

    bulk_meta = build_metadata(
        {"edition": "eth", "totalSupply": 10, "title": "bulk-airdrop"},
        {},
    )
    bulk_edition = client.create_edition(bulk_meta, "/fixtures/metadata/bulk.json")
    store = IdempotencyStore()
    recipients = [
        f"0x00000000000000000000000000000000000000c{index}" for index in range(1, 6)
    ]

    def mint_one(index: int) -> dict[str, Any]:
        token_id = client.claim(bulk_edition, recipients[index])
        return {"index": index, "tokenId": token_id, "to": recipients[index]}

    payload = {"editionId": bulk_edition, "count": 5}
    first = run_bulk(
        mode="mock",
        count=5,
        idempotency_key="demo-bulk",
        payload=payload,
        mint_one=mint_one,
        store=store,
    )
    second = run_bulk(
        mode="mock",
        count=5,
        idempotency_key="demo-bulk",
        payload=payload,
        mint_one=mint_one,
        store=store,
    )
    report["steps"].append(
        {
            "name": "bulk",
            "editionId": bulk_edition,
            "firstCount": first["count"],
            "replayIdempotent": second["idempotent"],
            "remaining": client.remaining(bulk_edition),
        }
    )
    report["operator"] = MOCK_OPERATOR
    report["result"] = "PASS"
    return report
