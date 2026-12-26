"""Read-only Kairos probe. Never loads or prints an operator key."""

from __future__ import annotations

from typing import Any

from edition.chain_guard import assert_allowed_chain, assert_rpc_url
from edition.config import KAIROS_RPC_URL
from edition.rpc import RpcClient


def probe_kairos(rpc_url: str = KAIROS_RPC_URL) -> dict[str, Any]:
    assert_rpc_url(rpc_url)
    rpc = RpcClient(rpc_url, timeout=20)
    raw_chain = rpc.call("eth_chainId")
    chain_id = assert_allowed_chain(raw_chain, allow_mock=False)
    block_hex = str(rpc.call("eth_blockNumber"))
    net_version = str(rpc.call("net_version"))
    return {
        "rpc": rpc_url,
        "chainId": chain_id,
        "chainIdHex": str(raw_chain),
        "blockNumber": int(block_hex, 16),
        "blockNumberHex": block_hex,
        "netVersion": net_version,
        "mainnetBlocked": 8217,
        "result": "PASS",
    }
