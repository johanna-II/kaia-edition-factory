"""Kairos deploy and smoke. Operator key stays in the environment."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from eth_account import Account

from edition.abi import encode_call
from edition.chain_guard import assert_allowed_chain, assert_rpc_url
from edition.client import EditionClient
from edition.config import KAIROS_CHAIN_ID, KAIROS_RPC_URL
from edition.exceptions import ValidationError
from edition.keys import operator_key
from edition.metadata import build_metadata
from edition.rpc import RpcClient

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = ROOT / "artifacts"


def _artifact(name: str) -> dict[str, Any]:
    path = ARTIFACTS / f"{name}.json"
    if not path.exists():
        raise ValidationError(f"missing artifact {path.name}; compile contracts first")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValidationError(f"{path.name} must contain an object")
    return data


def _wait(rpc: RpcClient, tx_hash: str) -> dict[str, Any]:
    import time

    for _ in range(40):
        receipt = rpc.call("eth_getTransactionReceipt", [tx_hash])
        if receipt:
            if receipt.get("status") != "0x1":
                raise ValidationError(f"transaction failed: {tx_hash}")
            if not isinstance(receipt, dict):
                raise ValidationError("receipt must be an object")
            return receipt
        time.sleep(1.5)
    raise ValidationError(f"receipt timeout: {tx_hash}")


def _send_raw(rpc: RpcClient, tx: dict[str, Any]) -> str:
    key = operator_key()
    signed = Account.sign_transaction(tx, key)
    raw = signed.raw_transaction.hex()
    if not raw.startswith("0x"):
        raw = "0x" + raw
    return str(rpc.call("eth_sendRawTransaction", [raw]))


def deploy_kairos(rpc_url: str = KAIROS_RPC_URL) -> dict[str, str]:
    assert_rpc_url(rpc_url)
    rpc = RpcClient(rpc_url, timeout=20)
    chain_id = assert_allowed_chain(rpc.call("eth_chainId"), allow_mock=False)
    key = operator_key()
    account = Account.from_key(key)
    nonce = int(rpc.call("eth_getTransactionCount", [account.address, "pending"]), 16)
    gas_price = int(rpc.call("eth_gasPrice"), 16)

    def deploy(name: str, bytecode: str) -> str:
        nonlocal nonce
        tx = {
            "nonce": nonce,
            "gasPrice": gas_price,
            "gas": 3_500_000,
            "data": bytecode,
            "chainId": chain_id,
            "value": 0,
        }
        tx_hash = _send_raw(rpc, tx)
        nonce += 1
        receipt = _wait(rpc, tx_hash)
        address = receipt.get("contractAddress")
        if not address:
            raise ValidationError(f"{name} deploy missing contractAddress")
        return str(address)

    nft = deploy("EditionNFT", _artifact("EditionNFT")["bytecode"])
    drop_bytecode = _artifact("EditionDrop")["bytecode"]
    # constructor(address) appends the nft address
    ctor = nft.lower().removeprefix("0x").rjust(64, "0")
    drop = deploy("EditionDrop", drop_bytecode + ctor)
    auction = deploy("AuctionEscrow", _artifact("AuctionEscrow")["bytecode"] + ctor)

    set_minter = encode_call("setMinter(address)", [("address", drop)])
    tx = {
        "nonce": nonce,
        "gasPrice": gas_price,
        "gas": 200000,
        "to": nft,
        "data": set_minter,
        "chainId": KAIROS_CHAIN_ID,
        "value": 0,
    }
    _wait(rpc, _send_raw(rpc, tx))
    addresses = {"nft": nft, "drop": drop, "auction": auction, "chainId": str(chain_id)}
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    (ARTIFACTS / "addresses.kairos.json").write_text(
        json.dumps(addresses, indent=2), encoding="utf-8"
    )
    return {"nft": nft, "drop": drop, "auction": auction}


def run_kairos_smoke(rpc_url: str = KAIROS_RPC_URL) -> dict[str, Any]:
    addresses_path = ARTIFACTS / "addresses.kairos.json"
    if not addresses_path.exists():
        deploy_kairos(rpc_url)
    client = EditionClient(mode="live", rpc_url=rpc_url)
    operator = Account.from_key(operator_key()).address
    meta = build_metadata({"edition": "eth", "totalSupply": 1, "title": "kairos-smoke"}, {})
    edition_id = client.create_edition(meta, "https://example.invalid/kairos-smoke.json")
    token_id = client.claim(edition_id, operator)
    owner = client.owner_of(token_id)
    return {
        "mode": "live",
        "chainId": client.chain_id(),
        "editionId": edition_id,
        "tokenId": token_id,
        "owner": owner,
        "result": "PASS",
    }
