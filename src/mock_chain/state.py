"""In-memory KIP-17 / drop / auction state that mirrors the Solidity contracts."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any

from edition.keccak import selector

NFT = "0x00000000000000000000000000000000000000a1"
DROP = "0x00000000000000000000000000000000000000a2"
AUCTION = "0x00000000000000000000000000000000000000a3"
OPERATOR = "0x00000000000000000000000000000000000000b1"
BUYER = "0x00000000000000000000000000000000000000b2"
BIDDER = "0x00000000000000000000000000000000000000b3"


@dataclass
class Token:
    owner: str
    edition_id: int
    uri: str
    approved: str = "0x" + "00" * 20


@dataclass
class EditionRec:
    max_supply: int
    minted: int
    quantity_per_user: int
    price_kaia: int
    price_krw: int
    start_at: int
    end_at: int
    airdrop: bool
    coin_pay: bool
    offchain_pay: bool
    uri: str
    minted_by: dict[str, int] = field(default_factory=dict)


@dataclass
class AuctionRec:
    token_id: int
    seller: str
    start_price: int
    max_price: int
    highest_bid: int
    highest_bidder: str
    end_at: int
    settled: bool = False


class MockState:
    def __init__(self) -> None:
        self.now = int(time.time())
        self.block_number = 1
        self.balances: dict[str, int] = {
            OPERATOR: 1000 * 10**18,
            BUYER: 1000 * 10**18,
            BIDDER: 1000 * 10**18,
        }
        self.nonces: dict[str, int] = {}
        self.tokens: dict[int, Token] = {}
        self.next_token_id = 1
        self.editions: dict[int, EditionRec] = {}
        self.next_edition_id = 1
        self.auctions: dict[int, AuctionRec] = {}
        self.next_auction_id = 1
        self.used_refs: set[str] = set()
        self.receipts: dict[str, dict[str, Any]] = {}
        self.approvals_for_all: set[tuple[str, str]] = set()
        self.scenario = "ok"
        self.mint_times: list[float] = []

    def checksum(self, address: str) -> str:
        return "0x" + address.lower().removeprefix("0x")

    def balance(self, address: str) -> int:
        return self.balances.get(self.checksum(address), 0)

    def credit(self, address: str, amount: int) -> None:
        key = self.checksum(address)
        self.balances[key] = self.balance(key) + amount

    def debit(self, address: str, amount: int) -> None:
        key = self.checksum(address)
        if self.balance(key) < amount:
            raise RuntimeError("insufficient funds")
        self.balances[key] = self.balance(key) - amount

    def set_time(self, timestamp: int) -> None:
        self.now = timestamp

    def _require_owner(self, token_id: int) -> Token:
        token = self.tokens.get(token_id)
        if token is None:
            raise RuntimeError("token missing")
        return token

    def mint(self, to: str, edition_id: int, uri: str) -> int:
        token_id = self.next_token_id
        self.next_token_id += 1
        self.tokens[token_id] = Token(owner=self.checksum(to), edition_id=edition_id, uri=uri)
        return token_id

    def transfer(self, sender: str, src: str, dst: str, token_id: int) -> None:
        token = self._require_owner(token_id)
        src_n = self.checksum(src)
        dst_n = self.checksum(dst)
        sender_n = self.checksum(sender)
        if token.owner != src_n:
            raise RuntimeError("not owner")
        allowed = (
            sender_n == src_n
            or token.approved == sender_n
            or (src_n, sender_n) in self.approvals_for_all
        )
        if not allowed:
            raise RuntimeError("not authorized")
        token.owner = dst_n
        token.approved = "0x" + "00" * 20

    def create_edition(self, args: dict[str, Any]) -> int:
        edition_id = self.next_edition_id
        self.next_edition_id += 1
        price_kaia = int(args["priceKaia"])
        price_krw = int(args["priceKrw"])
        airdrop = price_kaia == 0 and price_krw == 0
        qty = int(args["quantityPerUser"]) or 1
        self.editions[edition_id] = EditionRec(
            max_supply=int(args["maxSupply"]),
            minted=0,
            quantity_per_user=qty,
            price_kaia=price_kaia,
            price_krw=price_krw,
            start_at=int(args["startAt"]),
            end_at=int(args["endAt"]),
            airdrop=airdrop,
            coin_pay=False if airdrop else bool(args["coinPay"]),
            offchain_pay=False if airdrop else bool(args["offchainPay"]),
            uri=str(args["uri"]),
        )
        return edition_id

    def _live(self, edition_id: int) -> EditionRec:
        edition = self.editions.get(edition_id)
        if edition is None:
            raise RuntimeError("unknown edition")
        if self.now < edition.start_at:
            raise RuntimeError("not started")
        if edition.end_at and self.now > edition.end_at:
            raise RuntimeError("ended")
        return edition

    def _mint_limited(self, edition: EditionRec, edition_id: int, to: str) -> int:
        if edition.minted >= edition.max_supply:
            raise RuntimeError("sold out")
        used = edition.minted_by.get(self.checksum(to), 0)
        if used >= edition.quantity_per_user:
            raise RuntimeError("per user limit")
        if self.scenario == "rate-limit":
            now = time.time()
            self.mint_times = [stamp for stamp in self.mint_times if now - stamp < 1]
            if len(self.mint_times) >= 1:
                raise RuntimeError("rate limited")
            self.mint_times.append(now)
        edition.minted += 1
        edition.minted_by[self.checksum(to)] = used + 1
        return self.mint(to, edition_id, edition.uri)

    def buy(self, buyer: str, edition_id: int, value: int) -> int:
        edition = self._live(edition_id)
        if edition.airdrop:
            raise RuntimeError("airdrop required")
        if not edition.coin_pay or value != edition.price_kaia:
            raise RuntimeError("wrong payment")
        self.debit(buyer, value)
        token_id = self._mint_limited(edition, edition_id, buyer)
        self.credit(OPERATOR, value)
        return token_id

    def claim(self, claimer: str, edition_id: int) -> int:
        edition = self._live(edition_id)
        if not edition.airdrop:
            raise RuntimeError("not airdrop")
        return self._mint_limited(edition, edition_id, claimer)

    def operator_mint(self, sender: str, edition_id: int, to: str) -> int:
        if self.checksum(sender) != OPERATOR:
            raise RuntimeError("not owner")
        edition = self._live(edition_id)
        return self._mint_limited(edition, edition_id, to)

    def mint_paid(self, sender: str, edition_id: int, to: str, payment_ref: str) -> int:
        if self.checksum(sender) != OPERATOR:
            raise RuntimeError("not owner")
        edition = self._live(edition_id)
        if not edition.offchain_pay:
            raise RuntimeError("offchain not allowed")
        if payment_ref in self.used_refs:
            raise RuntimeError("payment ref used")
        self.used_refs.add(payment_ref)
        return self._mint_limited(edition, edition_id, to)

    def create_auction(
        self, seller: str, token_id: int, start_price: int, max_price: int, end_at: int
    ) -> int:
        token = self._require_owner(token_id)
        if token.owner != self.checksum(seller):
            raise RuntimeError("not seller")
        self.transfer(seller, seller, AUCTION, token_id)
        auction_id = self.next_auction_id
        self.next_auction_id += 1
        self.auctions[auction_id] = AuctionRec(
            token_id=token_id,
            seller=self.checksum(seller),
            start_price=start_price,
            max_price=max_price,
            highest_bid=0,
            highest_bidder="",
            end_at=end_at,
        )
        return auction_id

    def bid(self, bidder: str, auction_id: int, value: int) -> None:
        auction = self.auctions.get(auction_id)
        if auction is None:
            raise RuntimeError("unknown auction")
        if auction.settled:
            raise RuntimeError("already settled")
        if self.now > auction.end_at:
            raise RuntimeError("auction closed")
        floor = auction.start_price if auction.highest_bid == 0 else auction.highest_bid + 1
        if value < floor:
            raise RuntimeError("bid too low")
        if auction.max_price and value > auction.max_price:
            raise RuntimeError("bid too high")
        self.debit(bidder, value)
        previous = auction.highest_bidder
        previous_bid = auction.highest_bid
        auction.highest_bid = value
        auction.highest_bidder = self.checksum(bidder)
        if previous:
            self.credit(previous, previous_bid)
        if auction.max_price and value == auction.max_price:
            self._settle(auction)

    def settle(self, auction_id: int) -> None:
        auction = self.auctions.get(auction_id)
        if auction is None:
            raise RuntimeError("unknown auction")
        if auction.settled:
            raise RuntimeError("already settled")
        if self.now <= auction.end_at:
            raise RuntimeError("auction open")
        self._settle(auction)

    def _settle(self, auction: AuctionRec) -> None:
        auction.settled = True
        if not auction.highest_bidder:
            self.transfer(AUCTION, AUCTION, auction.seller, auction.token_id)
            return
        self.transfer(AUCTION, AUCTION, auction.highest_bidder, auction.token_id)
        self.credit(auction.seller, auction.highest_bid)

    def call_view(self, to: str, data: str) -> str:
        target = self.checksum(to)
        payload = bytes.fromhex(data.removeprefix("0x"))
        sig = payload[:4]
        body = payload[4:]
        if target == NFT:
            if sig == selector("ownerOf(uint256)"):
                token_id = int.from_bytes(body[:32], "big")
                owner = self._require_owner(token_id).owner
                return "0x" + owner.removeprefix("0x").rjust(64, "0")
            if sig == selector("tokenURI(uint256)"):
                token_id = int.from_bytes(body[:32], "big")
                uri = self._require_owner(token_id).uri.encode("utf-8")
                padded = uri + (b"\x00" * ((32 - (len(uri) % 32)) % 32))
                return "0x" + (32).to_bytes(32, "big").hex() + len(uri).to_bytes(32, "big").hex() + padded.hex()
            if sig == selector("balanceOf(address)"):
                owner = "0x" + body[12:32].hex()
                count = sum(1 for token in self.tokens.values() if token.owner == self.checksum(owner))
                return "0x" + count.to_bytes(32, "big").hex()
        if target == DROP:
            if sig == selector("remaining(uint256)"):
                edition_id = int.from_bytes(body[:32], "big")
                edition = self.editions[edition_id]
                left = edition.max_supply - edition.minted
                return "0x" + left.to_bytes(32, "big").hex()
        if target == AUCTION:
            if sig == selector("auctions(uint256)"):
                auction_id = int.from_bytes(body[:32], "big")
                auction = self.auctions[auction_id]
                words = [
                    auction.token_id,
                    int(auction.seller, 16),
                    auction.start_price,
                    auction.max_price,
                    auction.highest_bid,
                    int(auction.highest_bidder or "0x0", 16),
                    auction.end_at,
                    1 if auction.settled else 0,
                    1,
                ]
                return "0x" + "".join(word.to_bytes(32, "big").hex() for word in words)
        raise RuntimeError("unknown view")

    def receipt(self, tx_hash: str, ok: bool, logs: list[dict[str, Any]] | None = None) -> dict[str, Any]:
        rec = {
            "transactionHash": tx_hash,
            "status": "0x1" if ok else "0x0",
            "blockNumber": hex(self.block_number),
            "logs": logs or [],
        }
        self.receipts[tx_hash] = rec
        self.block_number += 1
        return rec


