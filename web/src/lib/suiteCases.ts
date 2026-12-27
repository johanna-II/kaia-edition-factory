export type SuiteKind = "run" | "inspect" | "inventory";

export type SuiteCategory =
  | "pay"
  | "claim"
  | "auction"
  | "bulk"
  | "create"
  | "negative"
  | "mock"
  | "guard"
  | "inventory";

export type SuiteCase = {
  id: string;
  title: string;
  detail: string;
  category: SuiteCategory;
  kind: SuiteKind;
  href?: string;
  fixture?: string;
};

export const CATEGORY_LABELS: Record<SuiteCategory, string> = {
  pay: "pay",
  claim: "claim",
  auction: "auction",
  bulk: "bulk",
  create: "create",
  negative: "negative",
  mock: "mock rpc",
  guard: "guard",
  inventory: "inventory",
};

export const SUITE_CASES: readonly SuiteCase[] = [
  {
    id: "coin-buy",
    title: "KAIA coin purchase",
    detail: "Buy one token from the coin-sale fixture through mock JSON-RPC.",
    category: "pay",
    kind: "run",
    fixture: "coin-buy",
  },
  {
    id: "video-qr-claim",
    title: "Video QR airdrop claim",
    detail: "Claim the video airdrop as the selected mock account.",
    category: "claim",
    kind: "run",
    fixture: "video-qr-claim",
  },
  {
    id: "qr-claim-page",
    title: "Open QR claim page",
    detail: "Inspect the intalk claim URL and QR for the video fixture.",
    category: "claim",
    kind: "inspect",
    fixture: "video-qr-claim",
  },
  {
    id: "krw-start",
    title: "KRW order pending",
    detail: "Start a simulated off-chain KRW order. No mint yet.",
    category: "pay",
    kind: "run",
    fixture: "krw-offchain",
  },
  {
    id: "krw-confirm",
    title: "KRW payment confirmed",
    detail: "Start then confirm a simulated KRW payment. Mint stays a later step.",
    category: "pay",
    kind: "run",
    fixture: "krw-offchain",
  },
  {
    id: "krw-mint",
    title: "KRW mint after paid",
    detail: "Pending → paid → operator mint. The buyer does not sign the mint.",
    category: "pay",
    kind: "run",
    fixture: "krw-offchain",
  },
  {
    id: "auction-bid",
    title: "Auction bid",
    detail: "Place a mock KAIA bid from the bidder account on the open auction.",
    category: "auction",
    kind: "run",
    fixture: "auction",
  },
  {
    id: "auction-settle",
    title: "Auction settle",
    detail: "Bid if needed, advance mock time, and settle the auction.",
    category: "auction",
    kind: "run",
    fixture: "auction",
  },
  {
    id: "bulk-claim",
    title: "Bulk claim of 5",
    detail: "Claim five airdrop tokens as mock bulk recipients.",
    category: "bulk",
    kind: "run",
    fixture: "bulk",
  },
  {
    id: "bulk-replay",
    title: "Bulk idempotent replay",
    detail: "Replay the same bulk key and confirm no extra mint.",
    category: "bulk",
    kind: "run",
    fixture: "bulk",
  },
  {
    id: "create-airdrop",
    title: "Create airdrop edition",
    detail: "Mock factory operator creates a zero-price standard edition.",
    category: "create",
    kind: "run",
  },
  {
    id: "create-coin-sale",
    title: "Create KAIA sale",
    detail: "Create a standard edition priced in KAIA.",
    category: "create",
    kind: "run",
  },
  {
    id: "create-auction",
    title: "Create auction edition",
    detail: "Create an auction edition with legal start and max prices.",
    category: "create",
    kind: "run",
  },
  {
    id: "create-krw-mobile",
    title: "Create KRW mobile sale",
    detail: "Create a KRW edition on the mobile payment path.",
    category: "create",
    kind: "run",
  },
  {
    id: "claim-limit",
    title: "Per-account claim limit",
    detail: "A second claim from the same account is rejected.",
    category: "negative",
    kind: "run",
  },
  {
    id: "buy-airdrop",
    title: "Buy on airdrop rejected",
    detail: "Buying an airdrop edition is rejected. Claim is required.",
    category: "negative",
    kind: "run",
    fixture: "video-qr-claim",
  },
  {
    id: "claim-sale",
    title: "Claim on sale rejected",
    detail: "Claiming a KAIA sale edition is rejected.",
    category: "negative",
    kind: "run",
    fixture: "coin-buy",
  },
  {
    id: "operator-buy",
    title: "Operator cannot purchase",
    detail: "Purchases, claims, and bids cannot use the operator account.",
    category: "negative",
    kind: "run",
    fixture: "coin-buy",
  },
  {
    id: "create-btc",
    title: "edition=btc rejected",
    detail: "Create rejects kind btc. Only eth and auction are allowed.",
    category: "negative",
    kind: "run",
  },
  {
    id: "negative-price",
    title: "Negative price rejected",
    detail: "Create rejects a negative KAIA or KRW price.",
    category: "negative",
    kind: "run",
  },
  {
    id: "inverted-auction",
    title: "Inverted auction bounds",
    detail: "Create rejects auction max price below the start price.",
    category: "negative",
    kind: "run",
  },
  {
    id: "krw-unpaid-mint",
    title: "Mint before KRW paid",
    detail: "Operator mint is rejected while the off-chain order is still pending.",
    category: "negative",
    kind: "run",
    fixture: "krw-offchain",
  },
  {
    id: "bid-too-low",
    title: "Bid below floor rejected",
    detail: "A bid under the auction start or current high is rejected.",
    category: "negative",
    kind: "run",
    fixture: "auction",
  },
  {
    id: "scenario-ok",
    title: "Mock scenario ok",
    detail: "Set the mock chain scenario to ok and complete a KAIA buy.",
    category: "mock",
    kind: "run",
  },
  {
    id: "scenario-revert",
    title: "Mock scenario revert",
    detail: "Force mock revert, confirm the buy fails, then restore ok.",
    category: "mock",
    kind: "run",
  },
  {
    id: "scenario-rate-limit",
    title: "Mock scenario rate-limit",
    detail: "Two rapid claims hit the mock mint rate limit, then restore ok.",
    category: "mock",
    kind: "run",
  },
  {
    id: "mock-rpc-write",
    title: "Browser RPC stays read-only",
    detail: "POST eth_sendTransaction to /api/mock-rpc is rejected.",
    category: "mock",
    kind: "run",
  },
  {
    id: "kairos-probe",
    title: "Kairos read-only probe",
    detail: "Read Kairos chain id and block. No deploy and no operator key.",
    category: "guard",
    kind: "inspect",
    href: "/quality",
  },
  {
    id: "mainnet-blocked",
    title: "Mainnet 8217 blocked",
    detail: "Inspect the design guard: Kaia mainnet chain id 8217 stays blocked.",
    category: "guard",
    kind: "inventory",
    href: "/quality",
  },
  {
    id: "combo-helper",
    title: "CLI helper creates · 264",
    detail: "Inventory only. Combinatorial helper creates run in pytest, not this grid.",
    category: "inventory",
    kind: "inventory",
    href: "/quality#combo",
  },
  {
    id: "combo-cli",
    title: "CLI process creates · 114",
    detail: "Inventory only. python -m edition create covering rows.",
    category: "inventory",
    kind: "inventory",
    href: "/quality#combo",
  },
  {
    id: "combo-web",
    title: "Web factory creates · 241",
    detail: "Inventory only. Runs when the local factory is up. CI skip is not PASS.",
    category: "inventory",
    kind: "inventory",
    href: "/quality#combo",
  },
  {
    id: "pytest-total",
    title: "Pytest collected · 727",
    detail: "Inventory only. Five pytest layers. This card does not run pytest.",
    category: "inventory",
    kind: "inventory",
    href: "/quality#inventory",
  },
];

export const RUNNABLE_SUITE_IDS = SUITE_CASES.filter((item) => item.kind === "run").map((item) => item.id);

export const SEEDED_FIXTURE_IDS = ["coin-buy", "video-qr-claim", "krw-offchain", "auction", "bulk"] as const;

export const HOME_SUITE_CASES: readonly SuiteCase[] = SUITE_CASES.filter(
  (item) => item.kind === "run" || item.id === "qr-claim-page",
);
