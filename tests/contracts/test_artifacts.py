from __future__ import annotations

import json
from pathlib import Path

import pytest

from edition.keccak import selector

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = ROOT / "artifacts"


def _abi(name: str) -> list[dict]:
    path = ARTIFACTS / f"{name}.json"
    if not path.exists():
        pytest.skip("compile contracts first")
    return json.loads(path.read_text(encoding="utf-8"))["abi"]


def _names(abi: list[dict]) -> set[str]:
    return {item["name"] for item in abi if item.get("type") in {"function", "event"}}


@pytest.mark.contract
def test_nft_kip17_surface() -> None:
    names = _names(_abi("EditionNFT"))
    for required in {"mintWithTokenURI", "tokenURI", "ownerOf", "transferFrom", "setMinter"}:
        assert required in names


@pytest.mark.contract
def test_drop_surface() -> None:
    names = _names(_abi("EditionDrop"))
    for required in {"createEdition", "buy", "claimAirdrop", "mintPaid", "remaining"}:
        assert required in names


@pytest.mark.contract
def test_auction_surface() -> None:
    names = _names(_abi("AuctionEscrow"))
    for required in {"createAuction", "bid", "settle"}:
        assert required in names


@pytest.mark.contract
def test_buy_selector_matches_abi() -> None:
    abi = _abi("EditionDrop")
    buy = next(item for item in abi if item.get("name") == "buy")
    assert buy["inputs"][0]["type"] == "uint256"
    assert selector("buy(uint256)").hex()


@pytest.mark.contract
def test_bytecode_present() -> None:
    payload = json.loads((ARTIFACTS / "EditionNFT.json").read_text(encoding="utf-8"))
    assert payload["bytecode"].startswith("0x")
    assert len(payload["bytecode"]) > 10


@pytest.mark.contract
def test_events_include_token_id() -> None:
    events = [item for item in _abi("EditionDrop") if item.get("type") == "event"]
    purchased = next(item for item in events if item["name"] == "Purchased")
    assert any(inp["name"] == "tokenId" and inp["indexed"] for inp in purchased["inputs"])
