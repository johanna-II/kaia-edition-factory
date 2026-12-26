from __future__ import annotations

import pytest

from edition.chain_guard import assert_allowed_chain, assert_rpc_url, parse_chain_id
from edition.exceptions import ChainIdError, MainnetBlockedError


@pytest.mark.unit
def test_parse_hex_and_int() -> None:
    assert parse_chain_id("0x3e9") == 1001
    assert parse_chain_id(1001) == 1001


@pytest.mark.unit
def test_kairos_allowed() -> None:
    assert assert_allowed_chain(1001) == 1001
    assert assert_allowed_chain("0x3e9") == 1001


@pytest.mark.unit
def test_mainnet_blocked() -> None:
    with pytest.raises(MainnetBlockedError):
        assert_allowed_chain(8217)
    with pytest.raises(MainnetBlockedError):
        assert_allowed_chain("0x2019")


@pytest.mark.unit
def test_unknown_chain_blocked() -> None:
    with pytest.raises(ChainIdError):
        assert_allowed_chain(1)


@pytest.mark.unit
@pytest.mark.parametrize(
    "url",
    [
        "https://public-en.node.kaia.io",
        "https://archive-en.node.kaia.io",
        "https://example.invalid/8217",
    ],
)
def test_mainnet_rpc_blocked(url: str) -> None:
    with pytest.raises(MainnetBlockedError):
        assert_rpc_url(url)


@pytest.mark.unit
def test_kairos_rpc_allowed() -> None:
    assert_rpc_url("https://public-en-kairos.node.kaia.io")
