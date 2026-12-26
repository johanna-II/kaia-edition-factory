from __future__ import annotations

import json
import threading
from urllib.request import Request, urlopen

import pytest

from edition.config import MOCK_RPC_PORT
from mock_chain.server import serve


@pytest.mark.integration
def test_http_mock_chain_id() -> None:
    server = serve(port=MOCK_RPC_PORT)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        payload = json.dumps(
            {"jsonrpc": "2.0", "id": 1, "method": "eth_chainId", "params": []}
        ).encode("utf-8")
        req = Request(
            f"http://127.0.0.1:{MOCK_RPC_PORT}",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urlopen(req, timeout=5) as response:
            body = json.loads(response.read().decode("utf-8"))
        assert body["result"] == "0x3e9"
        with urlopen(f"http://127.0.0.1:{MOCK_RPC_PORT}", timeout=5) as health:
            assert b"mock" in health.read()
            assert health.headers.get("Access-Control-Allow-Origin") == "*"
    finally:
        server.shutdown()
        server.server_close()
