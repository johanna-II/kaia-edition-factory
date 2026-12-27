# kaia-edition-factory

Test data generator for KIP-17 NFT editions on Kaia.

The main purpose is to generate NFT test data automatically. One command combines payment methods, image resolutions and orientations, and claim limits, producing data that QA can use immediately to design and run tests. The goal is to reduce test preparation time by 98% or more and to remove the dependency on manually uploading images and entering details in the shared back office.

```powershell
$env:PYTHONPATH = "src"
python -m edition generate --out test-data
```

This offline command generates 42 data sets: 7 distribution types × 3 image orientations (landscape, portrait, square) × 2 resolutions. The output contains metadata JSON, PNG images, `manifest.json`, and `cases.csv` with expected results. Refresh the web download with `python scripts/make_web_test_data.py`.

`edition=btc` is rejected. Supported kinds are `eth` and `auction`. Klaytn is Kaia: live mode talks only to Kairos (`chain id 1001`). Mainnet `8217` is hard-blocked.

The public UI is mock-first. It mints through mock JSON-RPC and does not deploy to Kairos. Mock chain id `1001` is a local stand-in. Mock success is selector state-machine execution, not EVM execution of the contracts.

## Stack

| Layer | Technology |
|-------|------------|
| Contracts | Solidity 0.8.24 (`EditionNFT`, `EditionDrop`, `AuctionEscrow`) |
| CLI and mock chain | Python 3.12, `src/edition`, `src/mock_chain` |
| Web | Next.js 16, React 19, TypeScript `~6.0.3` |
| Tests | pytest (unit, integration, artifact contract, security, performance) |
| CI | GitHub Actions: mock pytest, frontend build, contract compile, security scan, optional Kairos smoke |

## Architecture

Default runtime is `--mode mock`: a local JSON-RPC selector state machine, either in-process or on port 8546. The web server uses the Python mock when `:8546` is healthy, otherwise an in-process TypeScript mock with the same methods. `--mode live` is CLI-only and talks to Kairos. There is no plugin host. `/api/kairos` and `python -m edition probe` are read-only. Live deploy needs a testnet-only operator key; a missing key is `SKIP`, not `PASS`. Operator keys never go to the browser.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/CHAIN.md](docs/CHAIN.md).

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

| Layer | Collected |
|-------|----------:|
| Unit | 65 |
| Integration | 648 |
| Contract (artifacts) | 6 |
| Security | 7 |
| Performance | 1 |
| **Total** | **727** |

Create covering arrays: **264** CLI helper, **114** CLI process, **241** web factory. The web 241 run only if the local factory on port 3460 is up. GitHub CI does not start Next.js, so those cases skip in CI. Skip is not PASS.

```powershell
$env:PYTHONPATH = "src"
python -m pytest tests/unit tests/integration tests/contracts tests/security tests/performance --mode mock
```

Compile contracts:

```powershell
python scripts/compile_contracts.py
```

Strategy and oracles: [docs/TESTING.md](docs/TESTING.md), [docs/CREATE_TEST_DESIGN.md](docs/CREATE_TEST_DESIGN.md).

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

Local preview port **3460** (combinatorial web tests expect this port):

```powershell
cd web
npm install
npx next dev -p 3460
```

Open [http://localhost:3460](http://localhost:3460). Docs: [http://localhost:3460/docs](http://localhost:3460/docs). Quality: [http://localhost:3460/quality](http://localhost:3460/quality).

The public UI is mock-first. Home seeds the five demo fixtures. Purchases, claims, and bids go through the mock JSON-RPC. There is no operator mint button, and operator keys never ship to the browser. The UI does not deploy contracts to Kairos.

Live site: [https://kaia-edition-factory.vercel.app](https://kaia-edition-factory.vercel.app).

## Honesty

Mock PASS is not a Kairos deploy. Artifact tests check ABI and bytecode files, not EVM execution. Sale windows from `future=` are written to metadata and are not applied on the current create path. Dual mock implementations (Python and TypeScript) can drift. Web catalog JSON can drift from mock-chain state. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — stack, runtime, mocks, trust boundaries, known seams
- [docs/TESTING.md](docs/TESTING.md) — suites, layer counts, CI map, skip rules
- [docs/CREATE_TEST_DESIGN.md](docs/CREATE_TEST_DESIGN.md) — create combinatorial factors and generated sizes
- [docs/CHAIN.md](docs/CHAIN.md) — networks, contracts, keys, mock vs live
- [docs/METADATA.md](docs/METADATA.md) — CLI metadata, fixtures, QR claim URLs
