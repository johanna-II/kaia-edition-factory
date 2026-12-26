from __future__ import annotations

import pytest

from edition.abi import decode_address, decode_string, decode_uint, encode_call
from edition.keccak import selector


@pytest.mark.unit
def test_selector_length() -> None:
    assert len(selector("buy(uint256)")) == 4


@pytest.mark.unit
def test_encode_buy() -> None:
    data = encode_call("buy(uint256)", [("uint256", 7)])
    assert data.startswith("0x")
    assert decode_uint("0x" + data[-64:]) == 7


@pytest.mark.unit
def test_encode_claim_and_string_uri() -> None:
    data = encode_call(
        "createEdition(uint256,uint256,uint256,uint256,uint64,uint64,bool,bool,string)",
        [
            ("uint256", 3),
            ("uint256", 1),
            ("uint256", 0),
            ("uint256", 0),
            ("uint64", 0),
            ("uint64", 0),
            ("bool", False),
            ("bool", False),
            ("string", "ipfs://x"),
        ],
    )
    assert "ipfs" not in data  # encoded as hex
    assert data.startswith("0x")


@pytest.mark.unit
def test_decode_helpers() -> None:
    assert decode_uint("0x0a") == 10
    assert decode_address("0x" + "00" * 12 + "11" * 20).endswith("11" * 20)
    raw = "0x" + (32).to_bytes(32, "big").hex() + (3).to_bytes(32, "big").hex() + b"abc".hex().ljust(64, "0")
    assert decode_string(raw) == "abc"
