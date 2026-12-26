"""Edition client shared by mock and live modes."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from edition.abi import decode_address, decode_string, decode_uint, encode_call
from edition.chain_guard import assert_allowed_chain, assert_rpc_url
from edition.config import KAIROS_CHAIN_ID, KAIROS_RPC_URL
from edition.exceptions import EditionError, ValidationError
from edition.keys import operator_key
from edition.rpc import RpcClient
from mock_chain.rpc import MockRPC
from mock_chain.state import AUCTION, BIDDER, BUYER, DROP, NFT, OPERATOR

ARTIFACTS = Path(__file__).resolve().parents[2] / "artifacts"


class EditionClient:
    def __init__(
        self,
        mode: str = "mock",
        rpc_url: str | None = None,
        in_process: MockRPC | None = None,
    ) -> None:
        if mode not in {"mock", "live"}:
            raise ValidationError("mode must be mock or live")
        self.mode = mode
        self.in_process = in_process
        if mode == "mock" and rpc_url is None and in_process is None:
            self.in_process = MockRPC()
        if mode == "live":
            url = rpc_url or KAIROS_RPC_URL
            assert_rpc_url(url)
            self.rpc: RpcClient | None = RpcClient(url)
            chain_id = self.rpc.chain_id()
            assert_allowed_chain(chain_id, allow_mock=False)
            self.addresses = _load_addresses()
        else:
            self.rpc = RpcClient(rpc_url) if rpc_url else None
            if self.rpc:
                self.rpc.chain_id()
            self.addresses = {"nft": NFT, "drop": DROP, "auction": AUCTION}

    def _rpc(self, method: str, params: list[Any] | None = None) -> Any:
        if self.in_process is not None:
            result = self.in_process.handle({"jsonrpc": "2.0", "id": 1, "method": method, "params": params or []})
            if "error" in result:
                raise EditionError(str(result["error"]["message"]))
            return result["result"]
        if self.rpc is None:
            raise EditionError("RPC client is not configured")
        return self.rpc.call(method, params)

    def chain_id(self) -> int:
        return assert_allowed_chain(self._rpc("eth_chainId"))

    def send(self, sender: str, to: str, data: str, value: int = 0) -> dict[str, Any]:
        if self.mode == "mock":
            tx_hash = self._rpc(
                "eth_sendTransaction",
                [{"from": sender, "to": to, "data": data, "value": hex(value)}],
            )
        else:
            tx_hash = self._send_live(to, data, value)
        receipt = self._rpc("eth_getTransactionReceipt", [tx_hash])
        if not isinstance(receipt, dict) or receipt.get("status") != "0x1":
            raise EditionError("transaction reverted")
        return receipt

    def _send_live(self, to: str, data: str, value: int) -> str:
        from eth_account import Account

        key = operator_key()
        account = Account.from_key(key)
        nonce = int(self._rpc("eth_getTransactionCount", [account.address, "pending"]), 16)
        gas_price = int(self._rpc("eth_gasPrice"), 16)
        tx = {
            "nonce": nonce,
            "gasPrice": gas_price,
            "gas": 800000,
            "to": to,
            "value": value,
            "data": data,
            "chainId": KAIROS_CHAIN_ID,
        }
        signed = Account.sign_transaction(tx, key)
        raw = signed.raw_transaction.hex()
        if not raw.startswith("0x"):
            raw = "0x" + raw
        return str(self._rpc("eth_sendRawTransaction", [raw]))

    def call(self, to: str, data: str) -> str:
        return str(self._rpc("eth_call", [{"to": to, "data": data}, "latest"]))

    def create_edition(self, meta: dict[str, Any], uri: str) -> int:
        start_at = 0
        end_at = 0
        coin_pay = int(meta.get("allowPaymentCoin") or 0) == 1
        offchain = int(meta.get("allowPaymentBankTransfer") or 0) == 1 or int(
            meta.get("allowPaymentMobile") or 0
        ) == 1
        data = encode_call(
            "createEdition(uint256,uint256,uint256,uint256,uint64,uint64,bool,bool,string)",
            [
                ("uint256", int(meta["fixedTotalSupply"])),
                ("uint256", int(meta["quantityPerUser"])),
                ("uint256", int(meta["fixedPriceCOIN"]) * 10**18),
                ("uint256", int(meta["fixedPriceWON"])),
                ("uint64", start_at),
                ("uint64", end_at),
                ("bool", coin_pay),
                ("bool", offchain),
                ("string", uri),
            ],
        )
        sender = OPERATOR if self.mode == "mock" else _live_address()
        receipt = self.send(sender, self.addresses["drop"], data)
        logs = receipt.get("logs") or []
        if logs and logs[0].get("topics") and len(logs[0]["topics"]) > 1:
            return int(logs[0]["topics"][1], 16)
        if self.in_process is not None:
            return self.in_process.state.next_edition_id - 1
        raise EditionError("edition id missing from receipt")

    def buy(self, edition_id: int, buyer: str, price_peb: int) -> int:
        data = encode_call("buy(uint256)", [("uint256", edition_id)])
        receipt = self.send(buyer, self.addresses["drop"], data, price_peb)
        return _token_from_receipt(receipt)

    def claim(self, edition_id: int, claimer: str) -> int:
        data = encode_call("claimAirdrop(uint256)", [("uint256", edition_id)])
        receipt = self.send(claimer, self.addresses["drop"], data)
        return _token_from_receipt(receipt)

    def operator_mint(self, edition_id: int, to: str) -> int:
        data = encode_call(
            "operatorMint(uint256,address)",
            [("uint256", edition_id), ("address", to)],
        )
        sender = OPERATOR if self.mode == "mock" else _live_address()
        receipt = self.send(sender, self.addresses["drop"], data)
        return _token_from_receipt(receipt)

    def mint_paid(self, edition_id: int, to: str, payment_ref: str) -> int:
        data = encode_call(
            "mintPaid(uint256,address,bytes32)",
            [("uint256", edition_id), ("address", to), ("bytes32", payment_ref)],
        )
        sender = OPERATOR if self.mode == "mock" else _live_address()
        receipt = self.send(sender, self.addresses["drop"], data)
        return _token_from_receipt(receipt)

    def owner_of(self, token_id: int) -> str:
        data = encode_call("ownerOf(uint256)", [("uint256", token_id)])
        return decode_address(self.call(self.addresses["nft"], data))

    def token_uri(self, token_id: int) -> str:
        data = encode_call("tokenURI(uint256)", [("uint256", token_id)])
        return decode_string(self.call(self.addresses["nft"], data))

    def remaining(self, edition_id: int) -> int:
        data = encode_call("remaining(uint256)", [("uint256", edition_id)])
        return decode_uint(self.call(self.addresses["drop"], data))

    def approve_auction(self, owner: str, token_id: int) -> None:
        data = encode_call(
            "approve(address,uint256)",
            [("address", self.addresses["auction"]), ("uint256", token_id)],
        )
        self.send(owner, self.addresses["nft"], data)

    def create_auction(
        self, seller: str, token_id: int, start_price: int, max_price: int, end_at: int
    ) -> int:
        self.approve_auction(seller, token_id)
        data = encode_call(
            "createAuction(uint256,uint256,uint256,uint64)",
            [
                ("uint256", token_id),
                ("uint256", start_price),
                ("uint256", max_price),
                ("uint64", end_at),
            ],
        )
        receipt = self.send(seller, self.addresses["auction"], data)
        logs = receipt.get("logs") or []
        if logs and logs[0].get("data"):
            return int(logs[0]["data"], 16)
        if self.in_process is not None:
            return self.in_process.state.next_auction_id - 1
        raise EditionError("auction id missing")

    def bid(self, auction_id: int, bidder: str, amount: int) -> None:
        data = encode_call("bid(uint256)", [("uint256", auction_id)])
        self.send(bidder, self.addresses["auction"], data, amount)

    def set_time(self, timestamp: int) -> None:
        if self.mode != "mock":
            raise ValidationError("time travel is mock-only")
        self._rpc("kaia_setTime", [timestamp])

    def settle(self, auction_id: int) -> None:
        data = encode_call("settle(uint256)", [("uint256", auction_id)])
        sender = OPERATOR if self.mode == "mock" else _live_address()
        self.send(sender, self.addresses["auction"], data)

    def now(self) -> int:
        if self.in_process is not None:
            return self.in_process.state.now
        return 0


def _token_from_receipt(receipt: dict[str, Any]) -> int:
    logs = receipt.get("logs") or []
    for log in logs:
        topics = log.get("topics") or []
        if len(topics) >= 4:
            return int(topics[3], 16)
        data = log.get("data") or "0x"
        if data not in {"0x", "0x0"} and len(data) >= 66:
            return int(data, 16)
    raise EditionError("token id missing from receipt")


def _load_addresses() -> dict[str, str]:
    path = ARTIFACTS / "addresses.kairos.json"
    if not path.exists():
        raise ValidationError("artifacts/addresses.kairos.json is missing; deploy to Kairos first")
    data = json.loads(path.read_text(encoding="utf-8"))
    return {"nft": str(data["nft"]), "drop": str(data["drop"]), "auction": str(data["auction"])}


def _live_address() -> str:
    from eth_account import Account

    return str(Account.from_key(operator_key()).address)


# Re-export mock accounts for CLI demos.
MOCK_OPERATOR = OPERATOR
MOCK_BUYER = BUYER
MOCK_BIDDER = BIDDER
