# Architecture

Kaia Edition Factory is a mock-first KIP-17 drop kit. The default runtime is a local JSON-RPC state machine. The public UI mints through that mock chain. Live Kairos work stays on the CLI and needs a testnet-only operator key.

Related notes: [CHAIN.md](CHAIN.md), [METADATA.md](METADATA.md), [TESTING.md](TESTING.md), [CREATE_TEST_DESIGN.md](CREATE_TEST_DESIGN.md).

## Purpose

The project lets an operator create standard (`eth`) and auction editions, then buy, claim, settle, and bulk-claim against a deterministic mock chain. KRW, bank, and mobile payments are simulated off-chain (`pending_offchain` → `paid`) before mint. `edition=btc` is rejected. Mainnet chain id `8217` is hard-blocked.

The public web app is a local factory workbench. It does not deploy contracts to Kairos.

## Stack

| Layer | Technology | Role |
|-------|------------|------|
| Contracts | Solidity 0.8.24 (`EditionNFT`, `EditionDrop`, `AuctionEscrow`) | Live bytecode and ABI. Compiled by `scripts/compile_contracts.py`. |
| Python CLI | Python 3.12, `src/edition` | Mock and live create, demo, probe, bulk, payments. |
| Python mock | `src/mock_chain` on `127.0.0.1:8546` | HTTP JSON-RPC with an in-memory selector state machine. |
| Web | Next.js 16, React 19, TypeScript `~6.0.3` | Mock-first UI. Local preview port **3460**. |
| Web mock | `web/src/server/mockChain.ts` | In-process TypeScript JSON-RPC with the same methods as the Python mock. |
| Tests | pytest | Unit, integration, artifact contract, security, performance. Create covering arrays in `tests/create_combo.py`. |
| CI | GitHub Actions | Python mock suite, frontend type-check/lint/build, contract compile, security scan, optional Kairos smoke. |

## Runtime

```mermaid
graph TB
    subgraph Browser
        UI[Next.js UI]
        WALLET[User wallet or mock account]
    end

    subgraph NextServer[Next.js server]
        FACTORY["/api/factory"]
        MOCKRPC["/api/mock-rpc read-only"]
        KAIROSAPI["/api/kairos read-only"]
        BRIDGE[rpcBridge]
        TSMOCK[in-process TS mock]
    end

    subgraph Python
        CLI[edition CLI]
        PYMOCK[Python mock :8546]
        PROBE[edition probe]
    end

    KAIROS[Kairos public RPC 1001]
    MAINNET[Mainnet 8217 blocked]

    UI --> FACTORY
    UI --> MOCKRPC
    UI --> KAIROSAPI
    WALLET --> UI
    FACTORY --> BRIDGE
    MOCKRPC --> BRIDGE
    BRIDGE -->|GET health| PYMOCK
    BRIDGE -->|fallback| TSMOCK
    CLI -->|--mode mock| PYMOCK
    CLI -->|--mode mock default in-process| PYMOCK
    CLI -->|--mode live| KAIROS
    PROBE --> KAIROS
    KAIROSAPI --> KAIROS
    CLI -.-> MAINNET
```

Default CLI mock uses an **in-process** Python `MockRPC`. `python -m mock_chain.run_server` is optional and listens on **8546**, never 5000.

The web server prefers the Python process when `GET http://127.0.0.1:8546` reports `mode=mock`. Otherwise it uses the in-process TypeScript mock. Backend detection is cached for three seconds.

## Mode switch

| Mode | Who selects it | Backend |
|------|----------------|---------|
| `mock` (default) | CLI `--mode mock`, pytest `--mode mock`, public UI | Local JSON-RPC. No operator key. |
| `live` | CLI `--mode live`, `live-smoke`, Kairos smoke workflow | Kairos only. Needs compiled artifacts, `artifacts/addresses.kairos.json`, and a testnet-only operator key. |

There is no plugin host and no extra chain adapter layer. The switch is `mock` or `live`, plus two mock JSON-RPC implementations (Python and TypeScript).

## Dual mock backends

| Backend | Process | Used by |
|---------|---------|---------|
| Python in-process | `MockRPC` inside `EditionClient` | CLI, demo, pytest helper creates |
| Python HTTP `:8546` | `python -m mock_chain.run_server` | Optional shared mock; web if healthy |
| TypeScript in-process | `InProcessMockRpc` in the Next.js server | Web when `:8546` is down |

Both mocks report chain id **1001** as a local stand-in for Kairos. That id is not proof of EVM execution. Mock transactions are deterministic hashes. Unlocked mock accounts (`…00b1` operator, `…00b2` buyer, `…00b3` bidder) send `eth_sendTransaction` without a private key. Mock JSON-RPC does not verify wallet signatures.

## Contracts vs mock selector state machine

Solidity contracts store editions, enforce supply and per-user limits, and check `startAt` / `endAt` in `_live`. They are compiled to `artifacts/*.json` for live deploy.

The Python and TypeScript mocks do **not** run that bytecode. Each backend:

1. Accepts JSON-RPC (`eth_sendTransaction`, `eth_call`, receipts, balances).
2. Reads the 4-byte selector from calldata.
3. Dispatches known methods (`createEdition`, `buy`, `claimAirdrop`, `mintPaid`, `operatorMint`, auction `bid` / `settle`, KIP-17 reads).
4. Updates an in-memory edition / token / auction map.

A mock PASS means the selector state machine accepted the call. It is not EVM execution of the contracts. Artifact tests check ABI names, selectors, and bytecode presence. They do not deploy or execute Solidity.

Live `--mode live` is the path that talks to Kairos with signed transactions.

## Data stores

| Store | Location | Contents |
|-------|----------|----------|
| Mock chain | In-memory in the chosen mock process | Balances, nonces, editions, tokens, auctions, receipts. Lost when the process restarts. |
| Web catalog | `web/.mock-chain/web-factory.json` (or `KAIA_FACTORY_CATALOG`) | Titles, fixtures, payment orders, bulk records. Seeded with five demo editions. |
| Fixtures | `fixtures/` and `web/public/fixtures/` | Metadata JSON, images, mock video. |
| Artifacts | `artifacts/*.json` | Compiled ABI and bytecode. Live addresses live in `artifacts/addresses.kairos.json` after deploy. |
| Signer choice | Browser `localStorage` key `kaia-signer` | Selected mock account or connected wallet address. Not chain state. |

The catalog and the mock chain can drift: the catalog lists titles and remaining supply that the factory last observed; the mock process holds minted counts. Restarting Next.js or the Python mock without reseeding is a known seam (below).

`web/src/lib/mockStore.ts` is unused leftover client cache. The UI does not mint from `localStorage`.

## Trust boundaries

| Boundary | Rule |
|----------|------|
| Browser | User wallet signs buy, claim, and bid. Create is submitted by the mock factory operator on the server. Operator keys never ship to the browser. |
| `/api/factory` | Server-only mutations against the mock JSON-RPC. |
| `/api/mock-rpc` | Read-only. `eth_sendRawTransaction` is rejected. Factory actions stay on `/api/factory`. |
| `/api/kairos` | Read-only public Kairos probe: chain id, block number, `net_version`. No deploy, no operator key. |
| CLI / CI | Live operator key is read from the environment. The repository never generates or stores that key. |
| Mainnet | Chain id `8217` and mainnet RPC hostnames are rejected. |

## Kairos boundary

- Live RPC: `https://public-en-kairos.node.kaia.io` (chain id 1001).
- `python -m edition probe` and `/api/kairos` are read-only.
- Live deploy and smoke need a funded **testnet-only** operator key that only the operator can create.
- Missing key ⇒ live smoke prints `SKIP` and exits 0. Deploy is not faked as PASS.
- Mock success on chain id 1001 is not a Kairos deploy.
- Mainnet 8217 stays blocked.

## Known seams

These are documented limits, not hidden PASS conditions.

1. **Sale window not applied on create.** Metadata `future=` writes `startAt` / `endAt` into the JSON metadata. `EditionClient.create_edition` and web `createOnChain` still pass `startAt=0` and `endAt=0` to `createEdition`. The contract and mock `_live` checks exist, but current create paths leave the window open. Combo tests assert metadata windows, not on-chain enforcement of `future`.
2. **Dual mock implementations.** Python `src/mock_chain` and TypeScript `web/src/server/mockChain.ts` reimplement the same selectors. They can drift. Web tests talk to whichever backend the factory selected.
3. **Catalog vs chain.** Web titles, fixture labels, and KRW orders live in the catalog JSON. Supply and ownership live on the mock chain. A stale catalog or an empty restarted mock triggers reseed.
4. **Mock is not EVM.** Selector dispatch can PASS while compiled bytecode would revert, or the reverse, if the two implementations diverge.
5. **Web combinatorial suite.** The 241 web create cases POST to `http://127.0.0.1:3460/api/factory` only when that factory is up. GitHub CI does not start Next.js, so those cases skip in CI.

Sale-window-on-create is left as a documented seam in this pass.
