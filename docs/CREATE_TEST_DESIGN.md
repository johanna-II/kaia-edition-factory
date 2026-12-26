# Create combinatorial test design

This note describes NFT **create** coverage. Pairwise alone is not the target.

## Surfaces

- CLI: `python -m edition create --mode mock -k ... -v -i -o`
- Helper path: `build_metadata` + `EditionClient.create_edition` on the in-process mock chain
- Web: create form fields posted to `/api/factory` (`action=create`)

`--mode` / `--rpc-url` select the backend. Live Kairos create is out of this suite. Mainnet 8217 stays blocked.

## CLI factors and levels

| Factor | Levels |
|--------|--------|
| `edition` | `eth`, `auction` |
| price/pay mode | airdrop `(0,0,auto)`; coin `(1,0,auto)`; coin_high `(3,0,auto)`; krw_auto `(0,1000,auto)`; krw_mobile; krw_bank; both `(2,25000,auto)`; coinmobile; coinbank |
| `totalSupply` | 1, 5, 20 |
| `quantityPerUser` | 1, 2, 10 |
| `future` | omitted (today), `2027-06-15` |
| `title` | omitted (default tag), `Combo create` |
| `-v` video | false, true |
| `-i` intalk | false, true |
| `-o` offline | false, true |
| `accessCode` | omitted, 111111 |
| `partnerID` | omitted, 19 |
| `groupID` | omitted, 999 |
| `id` (`authorID`) | omitted (100), 201 |
| `auctionStartPrice` | 1, 5 (auction only) |
| `auctionMaxPrice` | 100000, 50000 (auction only) |

Omitted `coin`/`krw`/`pay`/`totalSupply`/`quantityPerUser` collapse to the documented defaults. `edition=ETH` is accepted as `eth` and is checked in unit rules, not as a separate combinatorial level.

## Web factors and levels

The form/API expose a subset: `kind`, `title`, `totalSupply`, `quantityPerUser`, `coin`, `krw`, `pay`, `video`, `offline`, `intalk`, `auctionStartPrice`, `auctionMaxPrice`. Same collapsed price/pay modes and numeric levels as CLI. Web does not accept `future`, `accessCode`, `partnerID`, `groupID`, or `id`.

## Constraints

Happy-path rows keep only legal combinations:

- `edition=btc` and unknown kinds are negative cases
- explicit `pay` must match prices (`coin*` needs KAIA, `bank`/`mobile`/`coinbank`/`coinmobile` need KRW)
- unknown `pay` values are negative
- negative prices are negative
- auction `auctionMaxPrice >= auctionStartPrice` and both positive
- standard (`eth`) rows keep default auction bounds so those factors are not free variables

Invalid combinations are listed in `NEGATIVE_CASES` and are not mixed into the covering array.

## Strength and case count

Full cartesian of CLI levels is not feasible: 2×9×3×3×2^9×2×2 ≈ 250k raw rows before constraints, and most auction-bound mixes on `eth` are dummy. After collapsing equivalent omitted values, a 3-way covering array is generated deterministically, then:

1. every feasible 2-way and 3-way tuple of the factors above is present
2. the core `{edition/kind, price_mode, video, intalk, offline}` block is a full cartesian (higher-order / exhaustive for that pocket)
3. explicit boundaries: min supply, per-user limit above supply, auction start=max, all optional IDs set, all media flags on

Current generated sizes: **264** CLI helper creates, **114** CLI process creates (`python -m edition create`), **241** web factory creates, plus dedicated negative cases. `tests/unit/test_create_combo_design.py` pins those sizes (CLI helper 264, CLI process 114, web 241) and still requires 3-way coverage. Each CLI helper case creates a mock edition and checks metadata plus on-chain supply, prices, payment flags, and remaining inventory. Web cases POST to the local factory at `http://127.0.0.1:3460/api/factory` when it is running. If the factory is down, the 241 web cases skip. GitHub CI does not start Next.js, so CI skip is expected and is not PASS.

See [TESTING.md](TESTING.md) for suite commands, collected layer counts, and non-oracles.

## Intentionally untested here

- Live Kairos create (needs a testnet operator key; this suite is mock-only)
- Cartesian of unbounded integers (`totalSupply=10^9`, arbitrary titles)
- Web `future` / partner IDs (the helper does not expose them)
- Quantity `0` (CLI/web treat `0` as the default `1`)
