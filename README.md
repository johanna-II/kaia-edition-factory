# kaia-edition-factory

KIP-17 edition factory for Kaia.

`edition=btc` is rejected. Supported kinds are `eth` and `auction`. Klaytn is Kaia: live mode talks only to Kairos (`chain id 1001`). Mainnet `8217` is hard-blocked.

## First release

| Mode | What runs |
|------|-----------|
| `--mode mock` (default) | Deterministic local JSON-RPC / contract layer. No keys. |
| `--mode live` | Kairos public RPC `https://public-en-kairos.node.kaia.io` only. |

Purchases, airdrop claims, and auction bids in the web UI are signed by the user's wallet. Operator minting keys stay in environment variables or CI secrets. KRW / bank / phone payments are simulated off-chain as `pending_offchain` → `paid` before mint.

## Quick start (mock, end to end)

Python 3.12.

```powershell
python -m pip install -r requirements.txt
$env:PYTHONPATH = "src"
python -m edition demo --mode mock
```

Expected last line:

```text
RESULT: PASS
```

The demo covers a single KAIA buy, a video airdrop with AOS/iOS QR, simulated KRW mint, on-chain auction settle, and bulk claim of 5 with idempotent replay.

Create one edition:

```powershell
python -m edition create --mode mock -k edition=eth totalSupply=20 "title=Create test" quantityPerUser=10
python -m edition create --mode mock -k edition=eth totalSupply=20 title=Video -v -i -o
```

Optional mock JSON-RPC (port **8546**, never 5000):

```powershell
python -m mock_chain.run_server
```

## Tests

```powershell
$env:PYTHONPATH = "src"
python -m pytest tests/unit tests/integration tests/contracts tests/security tests/performance --mode mock
```

Compile contracts:

```powershell
python scripts/compile_contracts.py
```

## Live Kairos

Read-only probe (no key):

```powershell
$env:PYTHONPATH = "src"
python -m edition probe
```

Expected: `chainId` 1001 from `https://public-en-kairos.node.kaia.io`. Mainnet 8217 is blocked.

Live deploy and one smoke action need a funded **testnet-only** key that only you can create. This repository never generates or stores that key.

1. Create a new Kaia account used only on Kairos. Do not reuse a mainnet key.
2. Fund the address at [https://www.kaia.io/faucet](https://www.kaia.io/faucet).
3. Set `KAIA_PRIVATE_KEY` in your local secret store, or add it as the GitHub Actions secret `KAIA_PRIVATE_KEY` on `johanna-II/kaia-edition-factory`. Do not paste the key into chat, issues, or the web UI.
4. Run the **Kairos smoke** workflow (`workflow_dispatch`), or locally:

```powershell
python scripts/compile_contracts.py
python -m edition live-smoke
```

If the secret is absent, live smoke prints `SKIP` and exits 0. Deploy is not faked.

## Web

```powershell
cd web
npm install
npm run dev
```

The public UI is mock-first. Home seeds the five demo fixtures. Purchases, claims, and bids go through the mock JSON-RPC. There is no operator mint button, and operator keys never ship to the browser.

## Docs

- [docs/METADATA.md](docs/METADATA.md)
- [docs/CHAIN.md](docs/CHAIN.md)
- [docs/CREATE_TEST_DESIGN.md](docs/CREATE_TEST_DESIGN.md)
