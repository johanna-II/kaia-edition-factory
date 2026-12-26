# Chain

## Networks

| Network | Chain id | RPC | This project |
|---------|----------|-----|----------------|
| Kairos testnet | 1001 (`0x3e9`) | `https://public-en-kairos.node.kaia.io` | live |
| Kaia mainnet | 8217 | blocked | never |
| Mock JSON-RPC | 1001 | in-process or `http://127.0.0.1:8546` | default |

Ankr Kaia RPC is not used. Baobab hostnames are not used.

`assert_allowed_chain` raises on 8217. RPC URLs that look like mainnet are rejected.

## Contracts

- `EditionNFT` — KIP-17 / ERC-721. `mintWithTokenURI`, `tokenURI`, `ownerOf`.
- `EditionDrop` — `createEdition`, payable `buy`, `claimAirdrop`, `mintPaid` after simulated KRW, `operatorMint` for auction inventory.
- `AuctionEscrow` — NFT escrow, KAIA bids, refund of the previous bidder, settle to winner or return if unsold. A bid equal to `maxPrice` settles immediately.

Supply, per-user limits, and sale windows are enforced in the drop contract (and in the mock state machine) when `startAt` / `endAt` are set. Current create paths still pass `startAt=0` and `endAt=0`, so metadata `future=` is not applied on-chain. That seam is listed in [ARCHITECTURE.md](ARCHITECTURE.md).

## Keys

- User wallet signs buy, claim, and bid in the browser.
- `KAIA_OPERATOR_KEY` or `KAIA_PRIVATE_KEY` is read only by the CLI and GitHub Actions.
- The Next.js app does not load operator keys.
- Mock mode uses unlocked deterministic addresses and does not need a private key.

## Web mock RPC

The Next.js UI does not mint from `localStorage`. Browser actions call `/api/factory`, which speaks the mock JSON-RPC (`eth_sendTransaction` with unlocked mock accounts). `/api/mock-rpc` is read-only. `/api/kairos` is a read-only public Kairos probe. If `python -m mock_chain.run_server` is listening on `127.0.0.1:8546`, the web server uses that process. Otherwise it uses an in-process mock with the same methods.

Purchases, claims, and bids use the selected mock account or a connected wallet address. The operator account is used only on the server for create, paid KRW mint, auction inventory, and settle. Operator keys are not loaded by the web app. Mock JSON-RPC does not verify wallet signatures; live Kairos actions stay on the CLI.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the mode switch, dual mock backends, and trust boundaries.

## Mock vs live

`--mode mock` uses `src/mock_chain`. Transactions are deterministic hashes of sender, nonce, and calldata. Scenarios can force revert or rate-limit.

`python -m edition probe` reads Kairos chain id and block number with no operator key.

`--mode live` requires compiled artifacts, `artifacts/addresses.kairos.json`, and an operator key. The smoke workflow deploys if needed, creates one airdrop edition, and claims one token. Without `KAIA_PRIVATE_KEY` or `KAIA_OPERATOR_KEY`, live smoke prints `SKIP` and does not deploy.

## Bulk

Default mock bulk is 5. Live maximum is 20. The same idempotency key with the same payload returns the first result and does not mint again. Rate limit defaults to 5 mints per second.
