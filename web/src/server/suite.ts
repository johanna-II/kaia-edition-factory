import { MOCK_BIDDER, MOCK_BUYER, MOCK_OPERATOR } from "@/lib/accounts";
import type { ActionResult, FactorySnapshot, SignerKind } from "@/lib/factoryTypes";
import { SUITE_CASES } from "@/lib/suiteCases";
import {
  bidAuction,
  buyEdition,
  claimEdition,
  confirmKrw,
  createEdition,
  mintPaidOrder,
  openAuction,
  runBulk,
  settleAuction,
  snapshot,
  startKrw,
} from "./factory";
import { rpcCall } from "./rpcBridge";

type SuiteContext = {
  from: string;
  signerKind: SignerKind;
  origin: string;
};

function buyerOf(ctx: SuiteContext): { from: string; signerKind: SignerKind } {
  if (ctx.from && ctx.from.toLowerCase() !== MOCK_OPERATOR) {
    return { from: ctx.from, signerKind: ctx.signerKind };
  }
  return { from: MOCK_BUYER, signerKind: "mock-buyer" };
}

function result(
  message: string,
  signedBy: string,
  signerKind: ActionResult["signerKind"],
  assertions: ActionResult["assertions"],
  extra: Partial<ActionResult> = {},
): ActionResult {
  const ok = assertions.every((item) => item.pass);
  return { ok, message, signedBy, signerKind, assertions, ...extra };
}

async function expectReject(
  label: string,
  run: () => Promise<unknown>,
  match?: RegExp,
): Promise<{ pass: boolean; detail: string }> {
  try {
    await run();
    return { pass: false, detail: `${label} unexpectedly succeeded` };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const pass = match ? match.test(detail) : true;
    return { pass, detail };
  }
}

async function withScenario<T>(scenario: string, run: () => Promise<T>): Promise<T> {
  await rpcCall("kaia_setScenario", [scenario]);
  try {
    return await run();
  } finally {
    await rpcCall("kaia_setScenario", ["ok"]);
  }
}

function fixtureEdition(snap: FactorySnapshot, fixture: string) {
  return snap.editions.find((item) => item.fixture === fixture);
}

async function ensureCoinSale(minRemaining = 1) {
  const snap = await snapshot();
  const existing = fixtureEdition(snap, "coin-buy");
  if (existing && existing.remaining >= minRemaining && existing.coin > 0) {
    return existing;
  }
  return createEdition({
    kind: "eth",
    title: "Suite coin sale",
    totalSupply: 20,
    quantityPerUser: 10,
    coin: 1,
    krw: 0,
    video: false,
    offline: false,
    intalk: false,
    pay: "",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
  });
}

async function ensureAirdrop(options: { quantityPerUser?: number; totalSupply?: number; video?: boolean } = {}) {
  const quantityPerUser = options.quantityPerUser ?? 1;
  const totalSupply = options.totalSupply ?? 5;
  return createEdition({
    kind: "eth",
    title: "Suite airdrop",
    totalSupply,
    quantityPerUser,
    coin: 0,
    krw: 0,
    video: Boolean(options.video),
    offline: false,
    intalk: Boolean(options.video),
    pay: "",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
  });
}

async function ensureVideoClaim(from: string) {
  const snap = await snapshot();
  const existing = fixtureEdition(snap, "video-qr-claim");
  if (existing && existing.remaining >= 1) {
    try {
      return existing;
    } catch {
      /* create below */
    }
  }
  void from;
  return ensureAirdrop({ quantityPerUser: 1, totalSupply: 5, video: true });
}

async function ensureKrw() {
  const snap = await snapshot();
  const existing = fixtureEdition(snap, "krw-offchain");
  if (existing && existing.remaining >= 1 && existing.krw > 0) {
    return existing;
  }
  return createEdition({
    kind: "eth",
    title: "Suite KRW sale",
    totalSupply: 5,
    quantityPerUser: 2,
    coin: 0,
    krw: 1000,
    video: false,
    offline: false,
    intalk: false,
    pay: "bank",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
  });
}

async function ensureBulk() {
  return createEdition({
    kind: "eth",
    title: "Suite bulk airdrop",
    totalSupply: 10,
    quantityPerUser: 1,
    coin: 0,
    krw: 0,
    video: false,
    offline: false,
    intalk: false,
    pay: "",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
  });
}

async function ensureOpenAuction() {
  const snap = await snapshot();
  const open = snap.auctions.find((item) => !item.settled);
  if (open) {
    return open;
  }
  const created = await createEdition({
    kind: "auction",
    title: "Suite auction",
    totalSupply: 1,
    quantityPerUser: 1,
    coin: 1,
    krw: 0,
    video: false,
    offline: false,
    intalk: false,
    pay: "",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
  });
  const opened = await openAuction(created.id, MOCK_BUYER, "mock-buyer");
  const next = await snapshot();
  const auction = next.auctions.find((item) => item.id === opened.auctionId);
  if (!auction) {
    throw new Error("suite auction missing after open");
  }
  return auction;
}

function nextBidKaia(auction: FactorySnapshot["auctions"][number]): number {
  const high = Number(auction.highestBidKaia);
  if (high > 0) {
    return Math.floor(high) + 1;
  }
  return Math.max(1, Math.floor(Number(auction.startPriceKaia)));
}

async function runNamed(caseId: string, ctx: SuiteContext): Promise<ActionResult> {
  const buyer = buyerOf(ctx);

  if (caseId === "coin-buy") {
    const edition = await ensureCoinSale();
    return buyEdition(edition.id, buyer.from, buyer.signerKind);
  }

  if (caseId === "video-qr-claim") {
    const edition = await ensureVideoClaim(buyer.from);
    try {
      return await claimEdition(edition.id, buyer.from, buyer.signerKind);
    } catch {
      const fresh = await ensureAirdrop({ quantityPerUser: 1, video: true });
      return claimEdition(fresh.id, buyer.from, buyer.signerKind);
    }
  }

  if (caseId === "krw-start") {
    const edition = await ensureKrw();
    return startKrw(edition.id, buyer.from, buyer.signerKind);
  }

  if (caseId === "krw-confirm") {
    const edition = await ensureKrw();
    const started = await startKrw(edition.id, buyer.from, buyer.signerKind);
    return confirmKrw(String(started.order?.orderId), buyer.from, buyer.signerKind);
  }

  if (caseId === "krw-mint") {
    const edition = await ensureKrw();
    const started = await startKrw(edition.id, buyer.from, buyer.signerKind);
    await confirmKrw(String(started.order?.orderId), buyer.from, buyer.signerKind);
    return mintPaidOrder(String(started.order?.orderId));
  }

  if (caseId === "auction-bid") {
    const auction = await ensureOpenAuction();
    return bidAuction(auction.id, MOCK_BIDDER, nextBidKaia(auction), "mock-bidder");
  }

  if (caseId === "auction-settle") {
    let auction = await ensureOpenAuction();
    if (!auction.highestBidder) {
      await bidAuction(auction.id, MOCK_BIDDER, nextBidKaia(auction), "mock-bidder");
      const snap = await snapshot();
      auction = snap.auctions.find((item) => item.id === auction.id) ?? auction;
    }
    return settleAuction(auction.id);
  }

  if (caseId === "bulk-claim") {
    const edition = await ensureBulk();
    return runBulk(edition.id, `suite-bulk-${Date.now()}`);
  }

  if (caseId === "bulk-replay") {
    const edition = await ensureBulk();
    const key = `suite-bulk-replay-${Date.now()}`;
    await runBulk(edition.id, key);
    return runBulk(edition.id, key);
  }

  if (caseId === "create-airdrop") {
    const edition = await createEdition({
      kind: "eth",
      title: "Suite create airdrop",
      totalSupply: 3,
      quantityPerUser: 1,
      coin: 0,
      krw: 0,
      video: false,
      offline: false,
      intalk: false,
      pay: "",
      auctionStartPrice: 1,
      auctionMaxPrice: 100000,
    });
    return result(
      `Created airdrop edition #${edition.id}. Mock factory operator signed create.`,
      MOCK_OPERATOR,
      "mock-operator",
      [
        { label: "Airdrop flag", pass: edition.airdrop, detail: String(edition.airdrop) },
        { label: "Kind eth", pass: edition.kind === "eth", detail: edition.kind },
      ],
    );
  }

  if (caseId === "create-coin-sale") {
    const edition = await createEdition({
      kind: "eth",
      title: "Suite create coin sale",
      totalSupply: 4,
      quantityPerUser: 2,
      coin: 1,
      krw: 0,
      video: false,
      offline: false,
      intalk: false,
      pay: "",
      auctionStartPrice: 1,
      auctionMaxPrice: 100000,
    });
    return result(
      `Created KAIA sale edition #${edition.id}.`,
      MOCK_OPERATOR,
      "mock-operator",
      [
        { label: "KAIA price", pass: edition.coin === 1, detail: String(edition.coin) },
        { label: "Not airdrop", pass: !edition.airdrop, detail: String(edition.airdrop) },
      ],
    );
  }

  if (caseId === "create-auction") {
    const edition = await createEdition({
      kind: "auction",
      title: "Suite create auction",
      totalSupply: 1,
      quantityPerUser: 1,
      coin: 1,
      krw: 0,
      video: false,
      offline: false,
      intalk: false,
      pay: "",
      auctionStartPrice: 2,
      auctionMaxPrice: 50,
    });
    return result(
      `Created auction edition #${edition.id}.`,
      MOCK_OPERATOR,
      "mock-operator",
      [
        { label: "Kind auction", pass: edition.kind === "auction", detail: edition.kind },
        { label: "Start price", pass: edition.auctionStartPrice === 2, detail: String(edition.auctionStartPrice) },
      ],
    );
  }

  if (caseId === "create-krw-mobile") {
    const edition = await createEdition({
      kind: "eth",
      title: "Suite create KRW mobile",
      totalSupply: 3,
      quantityPerUser: 1,
      coin: 0,
      krw: 2500,
      video: false,
      offline: false,
      intalk: false,
      pay: "mobile",
      auctionStartPrice: 1,
      auctionMaxPrice: 100000,
    });
    return result(
      `Created KRW mobile edition #${edition.id}.`,
      MOCK_OPERATOR,
      "mock-operator",
      [
        { label: "KRW price", pass: edition.krw === 2500, detail: String(edition.krw) },
        { label: "Pay mobile", pass: edition.pay === "mobile", detail: edition.pay },
      ],
    );
  }

  if (caseId === "claim-limit") {
    const edition = await ensureAirdrop({ quantityPerUser: 1, totalSupply: 3 });
    await claimEdition(edition.id, buyer.from, buyer.signerKind);
    const rejected = await expectReject(
      "second claim",
      () => claimEdition(edition.id, buyer.from, buyer.signerKind),
      /limit|per user|transaction reverted/i,
    );
    return result("Second claim from the same account was checked against the per-account limit.", buyer.from, buyer.signerKind, [
      { label: "Second claim rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "buy-airdrop") {
    const edition = (await snapshot()).editions.find((item) => item.airdrop) ?? (await ensureAirdrop());
    const rejected = await expectReject(
      "buy airdrop",
      () => buyEdition(edition.id, buyer.from, buyer.signerKind),
      /airdrop/i,
    );
    return result("Buying an airdrop edition was checked.", buyer.from, buyer.signerKind, [
      { label: "Buy rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "claim-sale") {
    const edition = await ensureCoinSale();
    const rejected = await expectReject(
      "claim sale",
      () => claimEdition(edition.id, buyer.from, buyer.signerKind),
      /not an airdrop|airdrop/i,
    );
    return result("Claiming a KAIA sale edition was checked.", buyer.from, buyer.signerKind, [
      { label: "Claim rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "operator-buy") {
    const edition = await ensureCoinSale();
    const rejected = await expectReject(
      "operator buy",
      () => buyEdition(edition.id, MOCK_OPERATOR, "mock-buyer"),
      /operator/i,
    );
    return result("Operator purchase was checked.", MOCK_OPERATOR, "mock-operator", [
      { label: "Operator rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "create-btc") {
    const rejected = await expectReject(
      "create btc",
      () =>
        createEdition({
          kind: "btc",
          title: "btc",
          totalSupply: 1,
          quantityPerUser: 1,
          coin: 0,
          krw: 0,
          video: false,
          offline: false,
          intalk: false,
          pay: "",
          auctionStartPrice: 1,
          auctionMaxPrice: 100000,
        }),
      /btc/i,
    );
    return result("Create with edition=btc was checked.", MOCK_OPERATOR, "mock-operator", [
      { label: "btc rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "negative-price") {
    const rejected = await expectReject(
      "negative price",
      () =>
        createEdition({
          kind: "eth",
          title: "negative",
          totalSupply: 1,
          quantityPerUser: 1,
          coin: -1,
          krw: 0,
          video: false,
          offline: false,
          intalk: false,
          pay: "",
          auctionStartPrice: 1,
          auctionMaxPrice: 100000,
        }),
      /negative/i,
    );
    return result("Create with a negative price was checked.", MOCK_OPERATOR, "mock-operator", [
      { label: "Negative price rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "inverted-auction") {
    const rejected = await expectReject(
      "inverted auction",
      () =>
        createEdition({
          kind: "auction",
          title: "inverted",
          totalSupply: 1,
          quantityPerUser: 1,
          coin: 1,
          krw: 0,
          video: false,
          offline: false,
          intalk: false,
          pay: "",
          auctionStartPrice: 10,
          auctionMaxPrice: 2,
        }),
      /auctionMaxPrice|>=/i,
    );
    return result("Create with inverted auction bounds was checked.", MOCK_OPERATOR, "mock-operator", [
      { label: "Inverted bounds rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "krw-unpaid-mint") {
    const edition = await ensureKrw();
    const started = await startKrw(edition.id, buyer.from, buyer.signerKind);
    const rejected = await expectReject(
      "unpaid mint",
      () => mintPaidOrder(String(started.order?.orderId)),
      /confirmed|paid|mint requires/i,
    );
    return result("Mint before a confirmed KRW payment was checked.", MOCK_OPERATOR, "mock-operator", [
      { label: "Unpaid mint rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "bid-too-low") {
    const auction = await ensureOpenAuction();
    const rejected = await expectReject(
      "low bid",
      () => bidAuction(auction.id, MOCK_BIDDER, 0, "mock-bidder"),
      /too low|bid/i,
    );
    return result("A bid below the auction floor was checked.", MOCK_BIDDER, "mock-bidder", [
      { label: "Low bid rejected", pass: rejected.pass, detail: rejected.detail },
    ]);
  }

  if (caseId === "scenario-ok") {
    return withScenario("ok", async () => {
      const edition = await ensureCoinSale();
      const bought = await buyEdition(edition.id, buyer.from, buyer.signerKind);
      return {
        ...bought,
        message: `Mock scenario ok. ${bought.message}`,
        assertions: [{ label: "Scenario ok", pass: true, detail: "ok" }, ...bought.assertions],
      };
    });
  }

  if (caseId === "scenario-revert") {
    return withScenario("revert", async () => {
      const edition = await ensureCoinSale();
      const rejected = await expectReject(
        "forced revert",
        () => buyEdition(edition.id, buyer.from, buyer.signerKind),
        /revert/i,
      );
      return result("Mock scenario revert forced the buy to fail. Scenario restored to ok.", buyer.from, buyer.signerKind, [
        { label: "Buy reverted", pass: rejected.pass, detail: rejected.detail },
      ]);
    });
  }

  if (caseId === "scenario-rate-limit") {
    await new Promise((resolve) => setTimeout(resolve, 1100));
    return withScenario("rate-limit", async () => {
      const edition = await ensureAirdrop({ quantityPerUser: 5, totalSupply: 5 });
      await claimEdition(edition.id, MOCK_BUYER, "mock-buyer");
      const rejected = await expectReject(
        "rate limit",
        () => claimEdition(edition.id, MOCK_BIDDER, "mock-bidder"),
        /rate limited/i,
      );
      return result("Mock scenario rate-limit rejected a second mint inside one second. Scenario restored to ok.", MOCK_BIDDER, "mock-bidder", [
        { label: "Rate limit hit", pass: rejected.pass, detail: rejected.detail },
      ]);
    });
  }

  if (caseId === "mock-rpc-write") {
    const response = await fetch(`${ctx.origin}/api/mock-rpc`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_sendTransaction",
        params: [{ from: MOCK_BUYER, to: MOCK_BUYER, data: "0x" }],
      }),
    });
    const body = (await response.json()) as { error?: { message?: string } };
    const detail = body.error?.message || `HTTP ${response.status}`;
    const pass = response.status === 400 && /read-only|factory/i.test(detail);
    return result("Browser mock-rpc write path was checked.", buyer.from, buyer.signerKind, [
      { label: "Write rejected", pass, detail },
    ]);
  }

  throw new Error(`unknown suite case ${caseId}`);
}

export async function runSuiteCase(
  caseId: string,
  from: string,
  signerKind: SignerKind,
  origin: string,
): Promise<ActionResult> {
  const known = SUITE_CASES.find((item) => item.id === caseId);
  if (!known) {
    throw new Error("unknown suite case");
  }
  if (known.kind !== "run") {
    throw new Error(`${known.id} is ${known.kind}, not a live mock run`);
  }
  return runNamed(caseId, { from, signerKind, origin });
}
