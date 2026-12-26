"""Hard-block Kaia mainnet and unknown chain ids."""

from __future__ import annotations

from edition.config import KAIA_MAINNET_CHAIN_ID, KAIROS_CHAIN_ID
from edition.exceptions import ChainIdError, MainnetBlockedError


def parse_chain_id(value: int | str) -> int:
    if isinstance(value, int):
        return value
    text = value.strip().lower()
    if text.startswith("0x"):
        return int(text, 16)
    return int(text)


def assert_allowed_chain(chain_id: int | str, *, allow_mock: bool = True) -> int:
    parsed = parse_chain_id(chain_id)
    if parsed == KAIA_MAINNET_CHAIN_ID:
        raise MainnetBlockedError("Kaia mainnet chain id 8217 is blocked")
    allowed = {KAIROS_CHAIN_ID}
    if allow_mock:
        allowed.add(KAIROS_CHAIN_ID)
    if parsed not in allowed:
        raise ChainIdError(f"chain id {parsed} is not Kairos (1001)")
    return parsed


def assert_rpc_url(url: str) -> None:
    lowered = url.lower()
    blocked = (
        "public-en.node.kaia.io",
        "kaia-mainnet",
        "cypress",
        "archive-en.node.kaia.io",
    )
    if any(token in lowered for token in blocked):
        raise MainnetBlockedError("mainnet RPC URL is blocked")
    if "8217" in lowered:
        raise MainnetBlockedError("mainnet chain id in RPC URL is blocked")
