"""JSON-RPC HTTP client used by mock and live modes."""

from __future__ import annotations

from typing import Any

import requests

from edition.chain_guard import assert_allowed_chain, assert_rpc_url
from edition.exceptions import EditionError
from edition.redact import redact


class RpcClient:
    def __init__(self, url: str, timeout: float = 15.0) -> None:
        assert_rpc_url(url)
        self.url = url
        self.timeout = timeout
        self._id = 0

    def call(self, method: str, params: list[Any] | None = None) -> Any:
        self._id += 1
        response = requests.post(
            self.url,
            json={"jsonrpc": "2.0", "id": self._id, "method": method, "params": params or []},
            timeout=self.timeout,
        )
        response.raise_for_status()
        payload = response.json()
        if "error" in payload:
            message = redact(str(payload["error"].get("message", payload["error"])))
            raise EditionError(message)
        return payload.get("result")

    def chain_id(self) -> int:
        raw = self.call("eth_chainId")
        return assert_allowed_chain(raw, allow_mock=True)
