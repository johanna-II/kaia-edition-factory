from __future__ import annotations

import pytest

from edition.client import MOCK_BIDDER, MOCK_BUYER, EditionClient
from edition.demo import run_mock_demo
from edition.exceptions import EditionError
from edition.metadata import build_metadata
from edition.rules import kaia_to_peb
from mock_chain.rpc import MockRPC
from mock_chain.state import BIDDER, BUYER


@pytest.mark.integration
def test_buy_and_supply_cap() -> None:
    client = EditionClient("mock")
    meta = build_metadata({"edition": "eth", "coin": 1, "totalSupply": 1, "quantityPerUser": 1}, {})
    edition_id = client.create_edition(meta, "/coin.json")
    token = client.buy(edition_id, MOCK_BUYER, kaia_to_peb(1))
    assert client.owner_of(token) == MOCK_BUYER
    assert client.remaining(edition_id) == 0
    with pytest.raises(EditionError):
        client.buy(edition_id, MOCK_BIDDER, kaia_to_peb(1))


@pytest.mark.integration
def test_wrong_payment_reverts() -> None:
    client = EditionClient("mock")
    meta = build_metadata({"edition": "eth", "coin": 1, "totalSupply": 2}, {})
    edition_id = client.create_edition(meta, "/coin.json")
    with pytest.raises(EditionError):
        client.buy(edition_id, MOCK_BUYER, 1)


@pytest.mark.integration
def test_airdrop_claim_and_not_airdrop() -> None:
    client = EditionClient("mock")
    drop = client.create_edition(build_metadata({"edition": "eth", "totalSupply": 2}, {}), "/a.json")
    token = client.claim(drop, MOCK_BUYER)
    assert client.token_uri(token) == "/a.json"
    paid = client.create_edition(
        build_metadata({"edition": "eth", "coin": 1, "totalSupply": 1}, {}), "/c.json"
    )
    with pytest.raises(EditionError):
        client.claim(paid, MOCK_BUYER)


@pytest.mark.integration
def test_quantity_per_user() -> None:
    client = EditionClient("mock")
    edition_id = client.create_edition(
        build_metadata({"edition": "eth", "totalSupply": 5, "quantityPerUser": 1}, {}),
        "/a.json",
    )
    client.claim(edition_id, MOCK_BUYER)
    with pytest.raises(EditionError):
        client.claim(edition_id, MOCK_BUYER)


@pytest.mark.integration
def test_offchain_mint_paid() -> None:
    client = EditionClient("mock")
    edition_id = client.create_edition(
        build_metadata({"edition": "eth", "krw": 1000, "pay": "mobile", "totalSupply": 2}, {}),
        "/k.json",
    )
    ref = "0x" + "11" * 32
    token = client.mint_paid(edition_id, MOCK_BUYER, ref)
    assert client.owner_of(token) == MOCK_BUYER
    with pytest.raises(EditionError):
        client.mint_paid(edition_id, MOCK_BIDDER, ref)


@pytest.mark.integration
def test_auction_bid_settle_and_unsold() -> None:
    client = EditionClient("mock")
    edition_id = client.create_edition(
        build_metadata(
            {"edition": "auction", "coin": 1, "totalSupply": 2, "quantityPerUser": 2},
            {},
        ),
        "/auc.json",
    )
    token = client.operator_mint(edition_id, MOCK_BUYER)
    end_at = client.now() + 30
    auction_id = client.create_auction(MOCK_BUYER, token, 10**18, 5 * 10**18, end_at)
    client.bid(auction_id, MOCK_BIDDER, 10**18)
    client.set_time(end_at + 1)
    client.settle(auction_id)
    assert client.owner_of(token) == MOCK_BIDDER

    token2 = client.operator_mint(edition_id, MOCK_BUYER)
    end2 = client.now() + 10
    auction2 = client.create_auction(MOCK_BUYER, token2, 10**18, 5 * 10**18, end2)
    client.set_time(end2 + 1)
    client.settle(auction2)
    assert client.owner_of(token2) == MOCK_BUYER


@pytest.mark.integration
def test_auction_outbid_refund() -> None:
    client = EditionClient("mock")
    edition_id = client.create_edition(
        build_metadata({"edition": "auction", "totalSupply": 1, "coin": 1}, {}),
        "/auc.json",
    )
    token = client.operator_mint(edition_id, MOCK_BUYER)
    end_at = client.now() + 50
    auction_id = client.create_auction(MOCK_BUYER, token, 10**18, 10 * 10**18, end_at)
    rpc = client.in_process
    assert rpc is not None
    before = rpc.state.balance(BIDDER)
    client.bid(auction_id, BIDDER, 10**18)
    client.bid(auction_id, BUYER, 2 * 10**18)
    assert rpc.state.balance(BIDDER) == before


@pytest.mark.integration
def test_future_window_blocks_claim() -> None:
    client = EditionClient("mock")
    rpc = client.in_process
    assert rpc is not None
    edition_id = rpc.state.create_edition(
        {
            "maxSupply": 1,
            "quantityPerUser": 1,
            "priceKaia": 0,
            "priceKrw": 0,
            "startAt": rpc.state.now + 100,
            "endAt": rpc.state.now + 200,
            "coinPay": False,
            "offchainPay": False,
            "uri": "/f.json",
        }
    )
    with pytest.raises(EditionError):
        client.claim(edition_id, MOCK_BUYER)
    client.set_time(rpc.state.now + 100)
    assert client.claim(edition_id, MOCK_BUYER) >= 1


@pytest.mark.integration
def test_demo_pass() -> None:
    report = run_mock_demo()
    assert report["result"] == "PASS"
    names = [step["name"] for step in report["steps"]]
    assert names == ["single-buy", "airdrop-claim", "offchain-krw", "auction-settle", "bulk"]


@pytest.mark.integration
def test_mock_rpc_chain_id() -> None:
    rpc = MockRPC()
    result = rpc.handle({"jsonrpc": "2.0", "id": 1, "method": "eth_chainId", "params": []})
    assert result["result"] == "0x3e9"


@pytest.mark.integration
def test_insufficient_balance() -> None:
    client = EditionClient("mock")
    rpc = client.in_process
    assert rpc is not None
    rpc.state.balances[MOCK_BUYER] = 0
    edition_id = client.create_edition(
        build_metadata({"edition": "eth", "coin": 1, "totalSupply": 1}, {}),
        "/c.json",
    )
    with pytest.raises(EditionError):
        client.buy(edition_id, MOCK_BUYER, kaia_to_peb(1))
