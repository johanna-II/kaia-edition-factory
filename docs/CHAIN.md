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

Supply, per-user limits, and sale windows are enforced in the drop contract (and in the mock state machine).

## Keys

- User wallet signs buy, claim, and bid in the browser.
- `KAIA_OPERATOR_KEY` or `KAIA_PRIVATE_KEY` is read only by the CLI and GitHub Actions.
- The Next.js app does not load operator keys.
- Mock mode uses unlocked deterministic addresses and does not need a private key.

## Mock vs live

`--mode mock` uses `src/mock_chain`. Transactions are deterministic hashes of sender, nonce, and calldata. Scenarios can force revert or rate-limit.

`--mode live` requires compiled artifacts, `artifacts/addresses.kairos.json`, and an operator key. The smoke workflow deploys if needed, creates one airdrop edition, and claims one token.

## Bulk

Default mock bulk is 5. Live maximum is 20. The same idempotency key with the same payload returns the first result and does not mint again. Rate limit defaults to 5 mints per second.
