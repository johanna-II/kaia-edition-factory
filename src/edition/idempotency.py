"""Remember bulk results so the same key does not mint twice."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from edition.exceptions import IdempotencyConflict


def payload_hash(payload: dict[str, Any]) -> str:
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


class IdempotencyStore:
    def __init__(self, path: Path | None = None) -> None:
        self.path = path
        self.records: dict[str, dict[str, Any]] = {}
        if path and path.exists():
            self.records = json.loads(path.read_text(encoding="utf-8"))

    def save(self) -> None:
        if not self.path:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps(self.records, indent=2), encoding="utf-8")

    def lookup(self, key: str, payload: dict[str, Any]) -> dict[str, Any] | None:
        record = self.records.get(key)
        if record is None:
            return None
        if record["hash"] != payload_hash(payload):
            raise IdempotencyConflict("idempotency key reused with a different payload")
        result = record["result"]
        if not isinstance(result, dict):
            return None
        return result

    def store(self, key: str, payload: dict[str, Any], result: dict[str, Any]) -> None:
        self.records[key] = {"hash": payload_hash(payload), "result": result}
        self.save()
