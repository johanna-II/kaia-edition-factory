# Metadata

Edition metadata is built from CLI flags and local fixtures. Third-party gallery APIs are not used.

## CLI inputs

| Input | Meaning |
|-------|---------|
| `edition=eth\|auction` | Drop kind. `btc` is rejected. |
| `totalSupply` | Max KIP-17 mints for the edition. Default 1. |
| `quantityPerUser` | Per-wallet cap. Default 1. |
| `coin` | KAIA price. `0` / omitted with `krw` omitted means airdrop (unless auction). |
| `krw` | Off-chain KRW price. Simulated; never sent to Kairos. |
| `pay` | `coinmobile`, `coinbank`, `mobile`, `bank`. Omitted → automatic from prices. |
| `future=yyyy-mm-dd` | Sale window start in metadata. End is +1 day, deadline +1 hour. Current create paths still pass `startAt=0` / `endAt=0` on-chain; see [ARCHITECTURE.md](ARCHITECTURE.md). |
| `-v` | Attach video fixture metadata. |
| `-i` | Intalk-only airdrop URL. |
| `-o` | Offline flag. |
| `accessCode`, `partnerID`, `groupID` | Optional integers. |
| `auctionStartPrice`, `auctionMaxPrice` | Auction bounds. Defaults 1 / 100000. |

## Files

- `fixtures/images/main.png` and `main-hires.png` — generated RGB fixtures.
- `fixtures/video/clip.mp4` — local mock clip. `scripts/make_fixtures.py` writes a 3-second 320×240 ffmpeg test clip when ffmpeg is on PATH; otherwise it keeps a checked-in fallback and reports that ffmpeg was unavailable.
- `fixtures/metadata/*.json` — static copy, image sizes, video sizes.

`tokenURI` values in mock point at `/fixtures/metadata/...`. The web app serves the same files from `web/public/fixtures`.

## Payment flags

Automatic payment flags:

- coin only → coin
- krw only → bank + mobile
- coin + krw → coin + bank + mobile
- explicit `pay=` overrides the automatic set
- airdrop and auction default to all payment flags off; auction inventory is operator-minted, then listed

Related: [CHAIN.md](CHAIN.md), [ARCHITECTURE.md](ARCHITECTURE.md), [TESTING.md](TESTING.md).

## Airdrop QR

Claim URLs are local (`/claim/{id}`). iOS and AOS both keep `https://` (or `http://` in local dev) so Android scanners open a real URL. bit.ly is not used.
