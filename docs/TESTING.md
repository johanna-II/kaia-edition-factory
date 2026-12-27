# Testing

Mock-first pytest suite. Live Kairos deploy is not part of the default run. Missing operator key is `SKIP`, not `PASS`.

## Why this strategy exists

The main purpose is automated test data generation. Preparing data previously required manual image uploads and data entry in a back-office admin page shared by QA, product managers, and other teams. Uploads could fail frontend validation, and a back-office problem could block testing entirely.

`python -m edition generate --out test-data` combines distribution types, image resolutions and orientations, and claim limits into reusable data for test design and execution. The target is to reduce test preparation time by 98% or more: `(manual time - automated time) / manual time × 100`. This is a target, and this repository does not publish a timing comparison. Generated data can then be used with the mock chain to verify purchases, claims, auctions, and rejection cases.

ISO/IEC 25010 organizes quality characteristics. ISO/IEC/IEEE 29119 informs test documentation and techniques such as boundary value analysis and state transition testing. NIST combinatorial testing informs the create covering arrays. KIP-17 and ERC-721 define the token interface, and JSON-RPC 2.0 defines the mock and testnet RPC format. These are references; this repository does not claim certification.

Create coverage design: [CREATE_TEST_DESIGN.md](CREATE_TEST_DESIGN.md). Architecture: [ARCHITECTURE.md](ARCHITECTURE.md). Chain and metadata: [CHAIN.md](CHAIN.md), [METADATA.md](METADATA.md).

## How to run

Python 3.12. From the repo root:

```powershell
python -m pip install -r requirements.txt
$env:PYTHONPATH = "src"
python -m pytest tests/unit tests/integration tests/contracts tests/security tests/performance --mode mock
```

Layer commands:

```powershell
python -m pytest tests/unit --mode mock
python -m pytest tests/integration --mode mock
python -m pytest tests/contracts --mode mock
python -m pytest tests/security --mode mock
python -m pytest tests/performance --mode mock
```

Compile artifacts before contract tests if `artifacts/*.json` is missing:

```powershell
python scripts/compile_contracts.py
```

Web create combinatorial tests need the local factory:

```powershell
cd web
npm install
npx next dev -p 3460
```

Default factory URL: `http://127.0.0.1:3460/api/factory` (`KAIA_WEB_FACTORY_URL` overrides). If that URL is down, those cases **skip**. They do not count as PASS.

Frontend checks (no pytest):

```powershell
cd web
npm run type-check
npm run lint
npm run build
```

Read-only Kairos probe (no key):

```powershell
$env:PYTHONPATH = "src"
python -m edition probe
```

## Layers

Collected with `pytest --collect-only --mode mock` on this tree:

| Layer | Path | Collected | Runner | What it pins down |
|-------|------|----------:|--------|-------------------|
| Unit | `tests/unit` | 65 | pytest | Rules, ABI helpers, chain guards, metadata/QR, create-combo design, web form field presence |
| Integration | `tests/integration` | 648 | pytest + mock JSON-RPC | Mock buy/claim/auction/bulk, HTTP mock `:8546`, 264 helper creates, 114 CLI process creates, 241 web creates when the factory is up |
| Contract | `tests/contracts` | 6 | pytest | Compiled ABI surface, `buy` selector, bytecode present. Not EVM execution. |
| Security | `tests/security` | 7 | pytest | Mainnet block, no keys in tree, live smoke skip, web bundle has no operator key names |
| Performance | `tests/performance` | 1 | pytest | Mock bulk of 5 under two seconds |
| **Total** | | **727** | | |

GitHub CI currently does not start Next.js. Integration collect still includes the 241 web create cases plus 6 web rejection cases; they skip unless the local factory answers.

## Create combinatorial strategy

Pairwise alone is not the target. Details: [CREATE_TEST_DESIGN.md](CREATE_TEST_DESIGN.md).

Generated sizes on this tree (also asserted as floors in `tests/unit/test_create_combo_design.py`):

| Surface | Generated cases | How it runs |
|---------|----------------:|-------------|
| CLI helper (`build_metadata` + `EditionClient.create_edition`) | **264** | In-process mock. Always runs in the integration suite. |
| CLI process (`python -m edition create`) | **114** | Subprocess create on the in-process mock. |
| Web factory (`POST /api/factory` `action=create`) | **241** | Only if the local factory on port 3460 is up. |

Plus dedicated negative cases (illegal kind, pay/price mismatch, negative prices, inverted auction bounds). Happy-path rows keep only legal combinations.

The generator is a deterministic 3-way covering array, plus a full cartesian of `{kind, price_mode, video, intalk, offline}`, plus explicit boundaries.

## Oracles

These are treated as oracles:

- Rule functions in `src/edition/rules.py` and web `createRules.ts` (kind, prices, pay flags, auction bounds).
- Mock chain remaining supply, prices, payment flags, and minted counts after a helper create.
- CLI JSON stdout after process create.
- Factory JSON after a web create (kind, title, supply, prices, flags, metadata URI suffix).
- Compiled ABI names and the `buy(uint256)` selector.
- Chain guard rejecting 8217 and mainnet RPC URLs.

## Non-oracles

These must not be read as proof:

- Mock chain id 1001. It is a local stand-in, not Kairos membership.
- Mock transaction success. Selector state machine, not EVM execution of `EditionDrop` / `EditionNFT` / `AuctionEscrow`.
- Artifact tests. They inspect JSON ABI/bytecode. They do not deploy.
- Public UI mint. Mock JSON-RPC only. The UI does not deploy to Kairos.
- `/api/kairos` and `python -m edition probe`. Read-only chain id / block. Not a deploy smoke.
- Hardcoded Quality page guard badges. Design intent, not live test output.
- Skipped web combo or skipped live smoke. Skip is not PASS.
- Catalog JSON remaining counts without a matching mock-chain read.

## CI map

| Workflow | Trigger | What runs | What does not run |
|----------|---------|-----------|-------------------|
| `ci.yml` | push/PR `main` | ruff, mypy, compile, pytest all five layers, coverage ≥ 80% | Next.js server, live Kairos |
| `frontend-ci.yml` | push/PR touching `web/**` | `type-check`, `lint`, `build` | pytest, web combo POSTs |
| `contracts.yml` | push/PR `main` | compile + `tests/contracts` | EVM deploy |
| `security.yml` | push `main`, manual | bandit, pip-audit, detect-secrets, `tests/security` | live key material |
| `kairos-smoke.yml` | `workflow_dispatch` | deploy/smoke only if the Actions secret is set | If the secret is absent, the job skips and does not deploy |

Web combinatorial coverage is a **local** gate. Document CI skip instead of claiming 241 web creates ran on GitHub.

## Live skip rule

Live deploy and smoke need a testnet-only operator key in the operator's secret store or CI. This repository never generates, stores, or prints that key.

If the key is missing, `python -m edition live-smoke` and the Kairos smoke workflow print `SKIP` and exit 0. Missing key is not PASS.

Mainnet 8217 stays blocked in mock and live paths.
