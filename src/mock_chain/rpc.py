"""JSON-RPC dispatcher for the mock Kaia node."""

from __future__ import annotations

from typing import Any

from edition.config import KAIROS_CHAIN_ID
from edition.keccak import keccak256, selector
from mock_chain.state import AUCTION, DROP, NFT, OPERATOR, MockState


def _tx_hash(sender: str, nonce: int, data: str) -> str:
    raw = f"{sender}:{nonce}:{data}:{KAIROS_CHAIN_ID}".encode("ascii")
    return "0x" + keccak256(raw).hex()


class MockRPC:
    def __init__(self, state: MockState | None = None) -> None:
        self.state = state or MockState()

    def handle(self, payload: dict[str, Any]) -> dict[str, Any]:
        method = payload.get("method")
        params = payload.get("params") or []
        req_id = payload.get("id", 1)
        try:
            result = self._dispatch(str(method), params)
            return {"jsonrpc": "2.0", "id": req_id, "result": result}
        except Exception as exc:  # noqa: BLE001 - JSON-RPC maps all failures
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {"code": -32000, "message": str(exc)},
            }

    def _dispatch(self, method: str, params: list[Any]) -> Any:
        if method in {"eth_chainId", "net_version"}:
            return hex(KAIROS_CHAIN_ID) if method == "eth_chainId" else str(KAIROS_CHAIN_ID)
        if method == "eth_blockNumber":
            return hex(self.state.block_number)
        if method == "eth_gasPrice":
            return hex(25_000_000_000)
        if method == "eth_estimateGas":
            return hex(210000)
        if method == "eth_getBalance":
            return hex(self.state.balance(params[0]))
        if method == "eth_getTransactionCount":
            addr = params[0].lower()
            return hex(self.state.nonces.get(addr, 0))
        if method == "eth_getCode":
            target = params[0].lower()
            return "0x6000" if target in {NFT, DROP, AUCTION} else "0x"
        if method == "eth_call":
            tx = params[0]
            return self.state.call_view(tx["to"], tx["data"])
        if method == "eth_getTransactionReceipt":
            return self.state.receipts.get(params[0])
        if method == "eth_sendTransaction":
            return self._send(params[0])
        if method == "eth_sendRawTransaction":
            return self._send_raw(params[0])
        if method == "kaia_setTime":
            self.state.set_time(int(params[0], 16) if isinstance(params[0], str) else int(params[0]))
            return True
        if method == "kaia_setScenario":
            self.state.scenario = str(params[0])
            return True
        if method == "kaia_credit":
            self.state.credit(params[0], int(params[1], 16) if isinstance(params[1], str) else int(params[1]))
            return True
        raise RuntimeError(f"method {method} not supported")

    def _send_raw(self, raw: str) -> str:
        from eth_account import Account

        signed = Account.recover_transaction(raw)
        # Decode is limited; live uses this path. Mock CLI uses eth_sendTransaction.
        tx = Account._parse_transaction(raw) if hasattr(Account, "_parse_transaction") else None
        if tx is None:
            raise RuntimeError("raw transactions require the live client encoder")
        tx["from"] = signed
        return self._send(tx)

    def _send(self, tx: dict[str, Any]) -> str:
        sender = tx["from"].lower()
        nonce = self.state.nonces.get(sender, 0)
        data = tx.get("data") or tx.get("input") or "0x"
        value = tx.get("value") or 0
        if isinstance(value, str):
            value = int(value, 16)
        to = (tx.get("to") or "").lower()
        tx_hash = _tx_hash(sender, nonce, data)
        self.state.nonces[sender] = nonce + 1
        try:
            if self.state.scenario == "revert":
                raise RuntimeError("forced revert")
            logs = self._execute(sender, to, data, int(value))
            self.state.receipt(tx_hash, True, logs)
        except Exception:
            self.state.receipt(tx_hash, False)
            raise
        return tx_hash

    def _execute(self, sender: str, to: str, data: str, value: int) -> list[dict[str, Any]]:
        payload = bytes.fromhex(data.removeprefix("0x") or "")
        if not payload:
            if value:
                self.state.debit(sender, value)
                self.state.credit(to, value)
            return []
        sig = payload[:4]
        body = payload[4:]

        def uint_at(index: int) -> int:
            start = index * 32
            return int.from_bytes(body[start : start + 32], "big")

        def addr_at(index: int) -> str:
            start = index * 32
            return "0x" + body[start + 12 : start + 32].hex()

        def string_at(index: int) -> str:
            offset = uint_at(index)
            length = int.from_bytes(body[offset : offset + 32], "big")
            start = offset + 32
            return body[start : start + length].decode("utf-8")

        if to == NFT:
            if sig == selector("setMinter(address)"):
                return []
            if sig == selector("approve(address,uint256)"):
                token_id = uint_at(1)
                token = self.state._require_owner(token_id)
                token.approved = addr_at(0)
                return []
            if sig == selector("setApprovalForAll(address,bool)"):
                self.state.approvals_for_all.add((sender, addr_at(0)))
                return []
            if sig == selector("transferFrom(address,address,uint256)"):
                self.state.transfer(sender, addr_at(0), addr_at(1), uint_at(2))
                return []
            raise RuntimeError("unknown nft method")

        if to == DROP:
            if sender != OPERATOR and sig == selector(
                "createEdition(uint256,uint256,uint256,uint256,uint64,uint64,bool,bool,string)"
            ):
                raise RuntimeError("not owner")
            if sig == selector(
                "createEdition(uint256,uint256,uint256,uint256,uint64,uint64,bool,bool,string)"
            ):
                edition_id = self.state.create_edition(
                    {
                        "maxSupply": uint_at(0),
                        "quantityPerUser": uint_at(1),
                        "priceKaia": uint_at(2),
                        "priceKrw": uint_at(3),
                        "startAt": uint_at(4),
                        "endAt": uint_at(5),
                        "coinPay": uint_at(6) == 1,
                        "offchainPay": uint_at(7) == 1,
                        "uri": string_at(8),
                    }
                )
                return [
                    {
                        "address": DROP,
                        "topics": [
                            "0x" + keccak256(b"EditionCreated(uint256,uint256,uint256,uint256,bool)").hex(),
                            "0x" + edition_id.to_bytes(32, "big").hex(),
                        ],
                        "data": "0x",
                    }
                ]
            if sig == selector("buy(uint256)"):
                edition_id = uint_at(0)
                token_id = self.state.buy(sender, edition_id, value)
                return [_mint_log("Purchased(uint256,address,uint256)", edition_id, sender, token_id)]
            if sig == selector("claimAirdrop(uint256)"):
                edition_id = uint_at(0)
                token_id = self.state.claim(sender, edition_id)
                return [_mint_log("AirdropClaimed(uint256,address,uint256)", edition_id, sender, token_id)]
            if sig == selector("operatorMint(uint256,address)"):
                edition_id = uint_at(0)
                token_id = self.state.operator_mint(sender, edition_id, addr_at(1))
                return [_mint_log("OffchainMinted(uint256,address,uint256,bytes32)", edition_id, addr_at(1), token_id)]
            if sig == selector("mintPaid(uint256,address,bytes32)"):
                edition_id = uint_at(0)
                ref = "0x" + body[64:96].hex()
                token_id = self.state.mint_paid(sender, edition_id, addr_at(1), ref)
                return [_mint_log("OffchainMinted(uint256,address,uint256,bytes32)", edition_id, addr_at(1), token_id)]
            raise RuntimeError("unknown drop method")

        if to == AUCTION:
            if sig == selector("createAuction(uint256,uint256,uint256,uint64)"):
                auction_id = self.state.create_auction(
                    sender, uint_at(0), uint_at(1), uint_at(2), uint_at(3)
                )
                return [{"address": AUCTION, "data": "0x" + auction_id.to_bytes(32, "big").hex(), "topics": []}]
            if sig == selector("bid(uint256)"):
                self.state.bid(sender, uint_at(0), value)
                return []
            if sig == selector("settle(uint256)"):
                self.state.settle(uint_at(0))
                return []
            raise RuntimeError("unknown auction method")

        raise RuntimeError("unknown contract")


def _mint_log(signature: str, edition_id: int, account: str, token_id: int) -> dict[str, Any]:
    return {
        "address": DROP,
        "topics": [
            "0x" + keccak256(signature.encode("ascii")).hex(),
            "0x" + edition_id.to_bytes(32, "big").hex(),
            "0x" + account.lower().removeprefix("0x").rjust(64, "0"),
            "0x" + token_id.to_bytes(32, "big").hex(),
        ],
        "data": "0x",
    }


