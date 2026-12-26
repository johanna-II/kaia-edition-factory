"""Off-chain KRW payment simulation. Confirmation happens before mint."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from pathlib import Path
from uuid import uuid4

from edition.exceptions import ValidationError
from edition.keccak import keccak256


@dataclass
class Order:
    order_id: str
    edition_id: int
    buyer: str
    method: str
    amount_krw: int
    status: str
    payment_ref: str


class PaymentBook:
    def __init__(self, path: Path | None = None) -> None:
        self.path = path
        self.orders: dict[str, Order] = {}
        if path and path.exists():
            raw = json.loads(path.read_text(encoding="utf-8"))
            for item in raw:
                order = Order(**item)
                self.orders[order.order_id] = order

    def save(self) -> None:
        if not self.path:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        payload = [asdict(order) for order in self.orders.values()]
        self.path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    def create(self, edition_id: int, buyer: str, method: str, amount_krw: int) -> Order:
        if method not in {"bank", "mobile", "coinbank", "coinmobile"}:
            raise ValidationError("off-chain order needs bank, mobile, coinbank, or coinmobile")
        if amount_krw <= 0:
            raise ValidationError("KRW amount must be positive")
        order_id = uuid4().hex
        ref = "0x" + keccak256(order_id.encode("ascii")).hex()
        order = Order(
            order_id=order_id,
            edition_id=edition_id,
            buyer=buyer.lower(),
            method=method,
            amount_krw=amount_krw,
            status="pending_offchain",
            payment_ref=ref,
        )
        self.orders[order_id] = order
        self.save()
        return order

    def confirm(self, order_id: str) -> Order:
        order = self.orders[order_id]
        if order.status not in {"pending_offchain", "paid"}:
            raise ValidationError("order cannot be confirmed")
        order.status = "paid"
        self.save()
        return order

    def mark_minted(self, order_id: str) -> Order:
        order = self.orders[order_id]
        if order.status != "paid":
            raise ValidationError("mint requires a confirmed off-chain payment")
        order.status = "minted"
        self.save()
        return order

    def get(self, order_id: str) -> Order:
        return self.orders[order_id]


def payment_ref_bytes(ref: str) -> bytes:
    return bytes.fromhex(ref.removeprefix("0x"))
