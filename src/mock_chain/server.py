"""HTTP JSON-RPC server. Default port 8546 so it never collides with :5000."""

from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

from edition.config import MOCK_RPC_HOST, MOCK_RPC_PORT
from mock_chain.rpc import MockRPC


class _Handler(BaseHTTPRequestHandler):
    rpc: MockRPC

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A003
        return

    def _cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_POST(self) -> None:  # noqa: N802
        length = int(self.headers.get("Content-Length", "0"))
        payload = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
        body: dict[str, Any] | list[dict[str, Any]]
        if isinstance(payload, list):
            body = [self.rpc.handle(item) for item in payload]
        else:
            body = self.rpc.handle(payload)
        encoded = json.dumps(body).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self._cors()
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self) -> None:  # noqa: N802
        encoded = b'{"status":"ok","mode":"mock"}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self._cors()
        self.end_headers()
        self.wfile.write(encoded)


def serve(host: str = MOCK_RPC_HOST, port: int = MOCK_RPC_PORT) -> ThreadingHTTPServer:
    handler = type("BoundHandler", (_Handler,), {"rpc": MockRPC()})
    return ThreadingHTTPServer((host, port), handler)


def main() -> None:
    server = serve()
    print(f"mock JSON-RPC listening on http://{MOCK_RPC_HOST}:{MOCK_RPC_PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.shutdown()
