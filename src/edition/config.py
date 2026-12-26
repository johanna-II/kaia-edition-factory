"""Chain and runtime constants. Mainnet is never a valid target."""

from __future__ import annotations

KAIROS_CHAIN_ID = 1001
KAIA_MAINNET_CHAIN_ID = 8217
KAIROS_RPC_URL = "https://public-en-kairos.node.kaia.io"
MOCK_RPC_HOST = "127.0.0.1"
MOCK_RPC_PORT = 8546
BULK_DEFAULT_LIMIT = 5
BULK_LIVE_MAX = 20
RATE_LIMIT_PER_SEC = 5
ALLOWED_EDITIONS = frozenset({"eth", "auction"})
REJECTED_EDITIONS = frozenset({"btc"})
ALLOWED_PAY_METHODS = frozenset({"coinmobile", "coinbank", "mobile", "bank"})
