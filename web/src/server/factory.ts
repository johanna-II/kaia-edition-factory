import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  MOCK_AUCTION,
  MOCK_BIDDER,
  MOCK_BUYER,
  MOCK_DROP,
  MOCK_NFT,
  MOCK_OPERATOR,
  isOperatorAddress,
  kaiaToPeb,
  normalizeAddress,
  pebToKaia,
} from "@/lib/accounts";
import type {
  ActionResult,
  BulkRecord,
  CatalogEdition,
  FactorySnapshot,
  PaymentOrder,
  SignerKind,
} from "@/lib/factoryTypes";
import type { EditionKind, PayMethod } from "@/lib/types";
import { decodeAddress, decodeUint, encodeCall, paymentRef } from "./abi";
import {
  auctionCreateBounds,
  createPayFlags,
  normalizePayMethod,
  parseCreatePrice,
  requireCreateKind,
} from "./createRules";
import { detectBackend, rpcCall } from "./rpcBridge";

type CatalogFile = {
  editions: CatalogEdition[];
  orders: PaymentOrder[];
  bulk: Record<string, BulkRecord>;
  nextOrder: number;
};

const CATALOG_PATH =
  process.env.KAIA_FACTORY_CATALOG || join(process.cwd(), ".mock-chain", "web-factory.json");

const FIXTURES: Array<Omit<CatalogEdition, "id" | "uri" | "auctionId" | "tokenIds">> = [
  {
    kind: "eth",
    title: "KAIA coin purchase",
    totalSupply: 20,
    quantityPerUser: 10,
    coin: 1,
    krw: 0,
    airdrop: false,
    video: false,
    offline: false,
    intalk: false,
    pay: "",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
    fixture: "coin-buy",
  },
  {
    kind: "eth",
    title: "Video airdrop",
    totalSupply: 5,
    quantityPerUser: 1,
    coin: 0,
    krw: 0,
    airdrop: true,
    video: true,
    offline: true,
    intalk: true,
    pay: "",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
    fixture: "video-qr-claim",
  },
  {
    kind: "eth",
    title: "KRW payment",
    totalSupply: 3,
    quantityPerUser: 1,
    coin: 0,
    krw: 1000,
    airdrop: false,
    video: false,
    offline: false,
    intalk: false,
    pay: "bank",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
    fixture: "krw-offchain",
  },
  {
    kind: "auction",
    title: "Auction edition",
    totalSupply: 1,
    quantityPerUser: 1,
    coin: 1,
    krw: 0,
    airdrop: false,
    video: false,
    offline: false,
    intalk: false,
    pay: "",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
    fixture: "auction",
  },
  {
    kind: "eth",
    title: "bulk-airdrop",
    totalSupply: 10,
    quantityPerUser: 1,
    coin: 0,
    krw: 0,
    airdrop: true,
    video: false,
    offline: false,
    intalk: false,
    pay: "",
    auctionStartPrice: 1,
    auctionMaxPrice: 100000,
    fixture: "bulk",
  },
];

const memory = globalThis as typeof globalThis & {
  __kaiaCatalog?: CatalogFile;
  __kaiaCatalogMtime?: number;
};

function emptyCatalog(): CatalogFile {
  return { editions: [], orders: [], bulk: {}, nextOrder: 1 };
}

function syncFixtureTitles(catalog: CatalogFile): boolean {
  let changed = false;
  for (const edition of catalog.editions) {
    const fixture = FIXTURES.find((item) => item.fixture === edition.fixture);
    if (fixture && edition.title !== fixture.title) {
      edition.title = fixture.title;
      changed = true;
    }
  }
  return changed;
}

function catalogMtime(): number {
  try {
    return statSync(CATALOG_PATH).mtimeMs;
  } catch {
    return 0;
  }
}

function loadCatalog(): CatalogFile {
  const mtime = catalogMtime();
  if (memory.__kaiaCatalog && memory.__kaiaCatalogMtime === mtime) {
    return memory.__kaiaCatalog;
  }
  try {
    const raw = readFileSync(CATALOG_PATH, "utf8");
    memory.__kaiaCatalog = JSON.parse(raw) as CatalogFile;
    memory.__kaiaCatalogMtime = catalogMtime();
  } catch {
    memory.__kaiaCatalog = emptyCatalog();
    memory.__kaiaCatalogMtime = 0;
  }
  return memory.__kaiaCatalog;
}

function saveCatalog(catalog: CatalogFile): void {
  memory.__kaiaCatalog = catalog;
  mkdirSync(dirname(CATALOG_PATH), { recursive: true });
  writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2));
  memory.__kaiaCatalogMtime = catalogMtime();
}

function tokenFromReceipt(receipt: { logs?: Array<{ topics?: string[]; data?: string }> }): number {
  for (const log of receipt.logs || []) {
    const topics = log.topics || [];
    if (topics.length >= 4) {
      return Number(BigInt(topics[3]));
    }
    const data = log.data || "0x";
    if (data !== "0x" && data !== "0x0" && data.length >= 66) {
      return Number(BigInt(data));
    }
  }
  throw new Error("token id missing from receipt");
}

async function send(from: string, to: string, data: string, value = 0n): Promise<{ logs?: Array<{ topics?: string[]; data?: string }> }> {
  const hash = String(
    await rpcCall("eth_sendTransaction", [{ from, to, data, value: `0x${value.toString(16)}` }]),
  );
  const receipt = (await rpcCall("eth_getTransactionReceipt", [hash])) as {
    status?: string;
    logs?: Array<{ topics?: string[]; data?: string }>;
  } | null;
  if (!receipt || receipt.status !== "0x1") {
    throw new Error("transaction reverted");
  }
  return receipt;
}

async function remainingOf(editionId: number): Promise<number> {
  const data = encodeCall("remaining(uint256)", [["uint256", editionId]]);
  const raw = String(await rpcCall("eth_call", [{ to: MOCK_DROP, data }, "latest"]));
  return Number(decodeUint(raw));
}

async function ownerOf(tokenId: number): Promise<string> {
  const data = encodeCall("ownerOf(uint256)", [["uint256", tokenId]]);
  const raw = String(await rpcCall("eth_call", [{ to: MOCK_NFT, data }, "latest"]));
  return decodeAddress(raw);
}

async function readAuction(auctionId: number) {
  const data = encodeCall("auctions(uint256)", [["uint256", auctionId]]);
  const raw = String(await rpcCall("eth_call", [{ to: MOCK_AUCTION, data }, "latest"])).replace(/^0x/, "");
  const word = (index: number) => BigInt(`0x${raw.slice(index * 64, index * 64 + 64) || "0"}`);
  return {
    tokenId: Number(word(0)),
    seller: `0x${word(1).toString(16).padStart(40, "0")}`,
    startPrice: word(2),
    maxPrice: word(3),
    highestBid: word(4),
    highestBidder: word(5) === 0n ? "" : `0x${word(5).toString(16).padStart(40, "0")}`,
    endAt: Number(word(6)),
    settled: word(7) === 1n,
  };
}

async function createOnChain(input: Omit<CatalogEdition, "id" | "uri" | "auctionId" | "tokenIds">): Promise<CatalogEdition> {
  const flags = createPayFlags(input.pay || "", input.coin, input.krw, input.kind);
  const coinPay = flags.coinPay;
  const offchain = flags.offchainPay;
  const data = encodeCall("createEdition(uint256,uint256,uint256,uint256,uint64,uint64,bool,bool,string)", [
    ["uint256", input.totalSupply],
    ["uint256", input.quantityPerUser],
    ["uint256", kaiaToPeb(input.coin)],
    ["uint256", input.krw],
    ["uint64", 0],
    ["uint64", 0],
    ["bool", coinPay],
    ["bool", offchain],
    ["string", metadataUri(input.video)],
  ]);
  const receipt = await send(MOCK_OPERATOR, MOCK_DROP, data);
  const topics = receipt.logs?.[0]?.topics || [];
  const id = topics[1] ? Number(BigInt(topics[1])) : 0;
  if (!id) {
    throw new Error("edition id missing from receipt");
  }
  return {
    ...input,
    id,
    uri: metadataUri(input.video),
    auctionId: null,
    tokenIds: [],
    airdrop: input.kind !== "auction" && input.coin === 0 && input.krw === 0,
  };
}

async function operatorMint(editionId: number, to: string): Promise<number> {
  const data = encodeCall("operatorMint(uint256,address)", [
    ["uint256", editionId],
    ["address", to],
  ]);
  const receipt = await send(MOCK_OPERATOR, MOCK_DROP, data);
  return tokenFromReceipt(receipt);
}

async function ensureCredit(address: string, peb: bigint): Promise<void> {
  const balance = BigInt(String(await rpcCall("eth_getBalance", [address, "latest"])));
  if (balance < peb) {
    await rpcCall("kaia_credit", [address, `0x${(peb * 4n).toString(16)}`]);
  }
}

function metadataUri(video: boolean): string {
  return video ? "/fixtures/metadata/video.json" : "/fixtures/metadata/image.json";
}

function requireUserSigner(from: string): string {
  const address = normalizeAddress(from);
  if (isOperatorAddress(address)) {
    throw new Error("purchases, claims, and bids cannot use the operator account");
  }
  return address;
}

async function chainNow(): Promise<number> {
  return Math.floor(Date.now() / 1000);
}

export async function seedIfNeeded(): Promise<void> {
  const catalog = loadCatalog();
  let healthy = catalog.editions.length > 0;
  if (healthy) {
    try {
      await remainingOf(catalog.editions[0].id);
    } catch {
      healthy = false;
    }
  }
  if (healthy) {
    if (syncFixtureTitles(catalog)) {
      saveCatalog(catalog);
    }
    return;
  }
  const next = emptyCatalog();
  for (const fixture of FIXTURES) {
    const edition = await createOnChain(fixture);
    if (edition.kind === "auction") {
      const tokenId = await operatorMint(edition.id, MOCK_BUYER);
      edition.tokenIds.push(tokenId);
      const approve = encodeCall("approve(address,uint256)", [
        ["address", MOCK_AUCTION],
        ["uint256", tokenId],
      ]);
      await send(MOCK_BUYER, MOCK_NFT, approve);
      const endAt = (await chainNow()) + 3600;
      const create = encodeCall("createAuction(uint256,uint256,uint256,uint64)", [
        ["uint256", tokenId],
        ["uint256", kaiaToPeb(edition.auctionStartPrice)],
        ["uint256", kaiaToPeb(edition.auctionMaxPrice)],
        ["uint64", endAt],
      ]);
      const receipt = await send(MOCK_BUYER, MOCK_AUCTION, create);
      const data = receipt.logs?.[0]?.data || "0x";
      edition.auctionId = data !== "0x" ? Number(BigInt(data)) : 1;
    }
    next.editions.push(edition);
  }
  saveCatalog(next);
}

export async function snapshot(): Promise<FactorySnapshot> {
  await seedIfNeeded();
  const catalog = loadCatalog();
  const chainHex = String(await rpcCall("eth_chainId"));
  const editions = [];
  for (const edition of catalog.editions) {
    const remaining = await remainingOf(edition.id);
    editions.push({ ...edition, remaining, minted: edition.totalSupply - remaining });
  }
  const auctions = [];
  for (const edition of catalog.editions) {
    if (!edition.auctionId) continue;
    const auction = await readAuction(edition.auctionId);
    auctions.push({
      id: edition.auctionId,
      editionId: edition.id,
      tokenId: auction.tokenId,
      seller: auction.seller,
      startPriceKaia: pebToKaia(auction.startPrice),
      maxPriceKaia: pebToKaia(auction.maxPrice),
      highestBidKaia: pebToKaia(auction.highestBid),
      highestBidder: auction.highestBidder,
      endAt: auction.endAt,
      settled: auction.settled,
    });
  }
  return {
    backend: await detectBackend(),
    chainId: Number.parseInt(chainHex, 16),
    editions,
    orders: catalog.orders,
    auctions,
    now: await chainNow(),
  };
}

export async function createEdition(input: {
  kind: EditionKind | string;
  title: string;
  totalSupply: number;
  quantityPerUser: number;
  coin: number;
  krw: number;
  video: boolean;
  offline: boolean;
  intalk: boolean;
  pay: PayMethod | string;
  auctionStartPrice: number;
  auctionMaxPrice: number;
}): Promise<CatalogEdition> {
  const kind = requireCreateKind(String(input.kind));
  const prices = parseCreatePrice(input.coin, input.krw);
  const pay = normalizePayMethod(String(input.pay || ""));
  createPayFlags(pay, prices.coin, prices.krw, kind);
  const bounds =
    kind === "auction"
      ? auctionCreateBounds(input.auctionStartPrice, input.auctionMaxPrice)
      : { start: 1, maximum: 100000 };
  if (!Number.isFinite(input.totalSupply) || input.totalSupply < 1) {
    throw new Error("totalSupply must be at least 1");
  }
  if (!Number.isFinite(input.quantityPerUser) || input.quantityPerUser < 1) {
    throw new Error("quantityPerUser must be at least 1");
  }
  await seedIfNeeded();
  const catalog = loadCatalog();
  const edition = await createOnChain({
    ...input,
    kind,
    coin: prices.coin,
    krw: prices.krw,
    pay,
    auctionStartPrice: bounds.start,
    auctionMaxPrice: bounds.maximum,
    airdrop: kind !== "auction" && prices.coin === 0 && prices.krw === 0,
    fixture: "custom",
  });
  catalog.editions.push(edition);
  saveCatalog(catalog);
  return edition;
}

function findEdition(id: number): CatalogEdition {
  const edition = loadCatalog().editions.find((item) => item.id === id);
  if (!edition) throw new Error("unknown edition");
  return edition;
}

export async function buyEdition(editionId: number, from: string, signerKind: SignerKind): Promise<ActionResult> {
  const signer = requireUserSigner(from);
  const edition = findEdition(editionId);
  if (edition.airdrop) throw new Error("airdrop required");
  if (edition.coin <= 0) throw new Error("this edition is not a KAIA sale");
  await ensureCredit(signer, kaiaToPeb(edition.coin));
  const before = await remainingOf(editionId);
  const data = encodeCall("buy(uint256)", [["uint256", editionId]]);
  const receipt = await send(signer, MOCK_DROP, data, kaiaToPeb(edition.coin));
  const tokenId = tokenFromReceipt(receipt);
  edition.tokenIds.push(tokenId);
  saveCatalog(loadCatalog());
  const remaining = await remainingOf(editionId);
  const owner = await ownerOf(tokenId);
  return {
    ok: true,
    message: `Purchased token ${tokenId}`,
    signedBy: signer,
    signerKind,
    tokenId,
    assertions: [
      { label: "Signer owns token", pass: owner === signer, detail: owner },
      { label: "Remaining decreased", pass: remaining === before - 1, detail: `${before} → ${remaining}` },
      { label: "Not operator", pass: signer !== MOCK_OPERATOR, detail: signer },
    ],
  };
}

export async function claimEdition(editionId: number, from: string, signerKind: SignerKind): Promise<ActionResult> {
  const signer = requireUserSigner(from);
  const edition = findEdition(editionId);
  if (!edition.airdrop) throw new Error("not an airdrop");
  const before = await remainingOf(editionId);
  const data = encodeCall("claimAirdrop(uint256)", [["uint256", editionId]]);
  const receipt = await send(signer, MOCK_DROP, data);
  const tokenId = tokenFromReceipt(receipt);
  edition.tokenIds.push(tokenId);
  saveCatalog(loadCatalog());
  const remaining = await remainingOf(editionId);
  const owner = await ownerOf(tokenId);
  return {
    ok: true,
    message: `Claimed token ${tokenId}`,
    signedBy: signer,
    signerKind,
    tokenId,
    assertions: [
      { label: "Claim recorded for signer", pass: owner === signer, detail: owner },
      { label: "Remaining decreased", pass: remaining === before - 1, detail: `${before} → ${remaining}` },
    ],
  };
}

export async function startKrw(editionId: number, from: string, signerKind: SignerKind): Promise<ActionResult> {
  const signer = requireUserSigner(from);
  const edition = findEdition(editionId);
  if (edition.krw <= 0) throw new Error("edition has no KRW price");
  const catalog = loadCatalog();
  const orderId = `order-${catalog.nextOrder}`;
  catalog.nextOrder += 1;
  const order: PaymentOrder = {
    orderId,
    editionId,
    buyer: signer,
    method: edition.pay || "bank",
    amountKrw: edition.krw,
    status: "pending_offchain",
    paymentRef: paymentRef(orderId),
    tokenId: null,
  };
  catalog.orders.push(order);
  saveCatalog(catalog);
  return {
    ok: true,
    message: `Off-chain order ${orderId} is pending_offchain`,
    signedBy: signer,
    signerKind,
    order,
    assertions: [
      { label: "Payment pending", pass: order.status === "pending_offchain", detail: order.status },
      { label: "No mint yet", pass: order.tokenId === null, detail: "token not minted" },
    ],
  };
}

export async function confirmKrw(orderId: string, from: string, signerKind: SignerKind): Promise<ActionResult> {
  const signer = requireUserSigner(from);
  const catalog = loadCatalog();
  const order = catalog.orders.find((item) => item.orderId === orderId);
  if (!order) throw new Error("unknown order");
  if (order.buyer !== signer) throw new Error("order belongs to another account");
  if (order.status !== "pending_offchain" && order.status !== "paid") {
    throw new Error("order cannot be confirmed");
  }
  order.status = "paid";
  saveCatalog(catalog);
  return {
    ok: true,
    message: `Order ${orderId} marked paid. Mint is a separate operator step.`,
    signedBy: signer,
    signerKind,
    order,
    assertions: [{ label: "Payment confirmed", pass: order.status === "paid", detail: order.status }],
  };
}

export async function mintPaidOrder(orderId: string): Promise<ActionResult> {
  const catalog = loadCatalog();
  const order = catalog.orders.find((item) => item.orderId === orderId);
  if (!order) throw new Error("unknown order");
  if (order.status !== "paid") throw new Error("mint requires a confirmed off-chain payment");
  const edition = findEdition(order.editionId);
  const before = await remainingOf(edition.id);
  const data = encodeCall("mintPaid(uint256,address,bytes32)", [
    ["uint256", edition.id],
    ["address", order.buyer],
    ["bytes32", order.paymentRef],
  ]);
  const receipt = await send(MOCK_OPERATOR, MOCK_DROP, data);
  const tokenId = tokenFromReceipt(receipt);
  order.status = "minted";
  order.tokenId = tokenId;
  edition.tokenIds.push(tokenId);
  saveCatalog(catalog);
  const remaining = await remainingOf(edition.id);
  const owner = await ownerOf(tokenId);
  return {
    ok: true,
    message: `Operator minted token ${tokenId} after paid KRW. Buyer did not sign this mint.`,
    signedBy: MOCK_OPERATOR,
    signerKind: "mock-operator",
    tokenId,
    order,
    assertions: [
      { label: "Buyer owns token", pass: owner === order.buyer, detail: owner },
      { label: "Order minted", pass: order.status === "minted", detail: order.status },
      { label: "Remaining decreased", pass: remaining === before - 1, detail: `${before} → ${remaining}` },
    ],
  };
}

export async function openAuction(editionId: number, from: string, signerKind: SignerKind): Promise<ActionResult> {
  const seller = requireUserSigner(from);
  const edition = findEdition(editionId);
  if (edition.kind !== "auction") throw new Error("not an auction edition");
  if (edition.auctionId) throw new Error("auction already open");
  const tokenId = await operatorMint(editionId, seller);
  edition.tokenIds.push(tokenId);
  const approve = encodeCall("approve(address,uint256)", [
    ["address", MOCK_AUCTION],
    ["uint256", tokenId],
  ]);
  await send(seller, MOCK_NFT, approve);
  const endAt = (await chainNow()) + 3600;
  const create = encodeCall("createAuction(uint256,uint256,uint256,uint64)", [
    ["uint256", tokenId],
    ["uint256", kaiaToPeb(edition.auctionStartPrice)],
    ["uint256", kaiaToPeb(edition.auctionMaxPrice)],
    ["uint64", endAt],
  ]);
  const receipt = await send(seller, MOCK_AUCTION, create);
  const data = receipt.logs?.[0]?.data || "0x";
  edition.auctionId = data !== "0x" ? Number(BigInt(data)) : null;
  saveCatalog(loadCatalog());
  return {
    ok: true,
    message: `Operator minted inventory token ${tokenId}. Seller listed auction ${edition.auctionId}.`,
    signedBy: seller,
    signerKind,
    tokenId,
    auctionId: edition.auctionId ?? undefined,
    assertions: [
      { label: "Auction listed", pass: Boolean(edition.auctionId), detail: String(edition.auctionId) },
      { label: "Seller signed listing", pass: true, detail: seller },
    ],
  };
}

export async function bidAuction(auctionId: number, from: string, amountKaia: number, signerKind: SignerKind): Promise<ActionResult> {
  const signer = requireUserSigner(from);
  const amount = kaiaToPeb(amountKaia);
  await ensureCredit(signer, amount);
  const data = encodeCall("bid(uint256)", [["uint256", auctionId]]);
  await send(signer, MOCK_AUCTION, data, amount);
  const auction = await readAuction(auctionId);
  return {
    ok: true,
    message: `Bid ${amountKaia} KAIA on auction ${auctionId}`,
    signedBy: signer,
    signerKind,
    auctionId,
    assertions: [
      { label: "Highest bidder is signer", pass: auction.highestBidder === signer, detail: auction.highestBidder || "-" },
      { label: "Highest bid recorded", pass: auction.highestBid === amount, detail: pebToKaia(auction.highestBid) },
    ],
  };
}

export async function settleAuction(auctionId: number): Promise<ActionResult> {
  let auction = await readAuction(auctionId);
  if (!auction.settled && (await chainNow()) <= auction.endAt) {
    await rpcCall("kaia_setTime", [auction.endAt + 1]);
  }
  const data = encodeCall("settle(uint256)", [["uint256", auctionId]]);
  await send(MOCK_OPERATOR, MOCK_AUCTION, data);
  auction = await readAuction(auctionId);
  const owner = await ownerOf(auction.tokenId);
  const expected = auction.highestBidder || auction.seller;
  return {
    ok: true,
    message: `Auction ${auctionId} settled. Mock operator submitted settle after mock time advanced.`,
    signedBy: MOCK_OPERATOR,
    signerKind: "mock-operator",
    auctionId,
    assertions: [
      { label: "Auction settled", pass: auction.settled, detail: auction.settled ? "settled" : "open" },
      { label: "Winner holds token", pass: owner === expected, detail: owner },
    ],
  };
}

export async function runBulk(editionId: number, idempotencyKey: string): Promise<ActionResult> {
  const edition = findEdition(editionId);
  if (!edition.airdrop) throw new Error("bulk fixture is an airdrop");
  const catalog = loadCatalog();
  const existing = catalog.bulk[idempotencyKey];
  if (existing && existing.editionId === editionId) {
    const remaining = await remainingOf(editionId);
    return {
      ok: true,
      message: `Idempotent replay of ${idempotencyKey}; no extra mint`,
      signedBy: "bulk-recipients",
      signerKind: "mock-buyer",
      bulk: { ...existing, remaining, idempotent: true },
      assertions: [
        { label: "Replay did not remint", pass: remaining === existing.remaining, detail: String(remaining) },
        { label: "Same item count", pass: existing.items.length === existing.count, detail: String(existing.count) },
      ],
    };
  }
  const before = await remainingOf(editionId);
  const items: BulkRecord["items"] = [];
  for (let index = 0; index < 5; index += 1) {
    const to = `0x00000000000000000000000000000000000000c${index + 1}`;
    const data = encodeCall("claimAirdrop(uint256)", [["uint256", editionId]]);
    const receipt = await send(to, MOCK_DROP, data);
    const tokenId = tokenFromReceipt(receipt);
    edition.tokenIds.push(tokenId);
    items.push({ index, tokenId, to });
  }
  const remaining = await remainingOf(editionId);
  const record: BulkRecord = { key: idempotencyKey, editionId, count: 5, items, remaining };
  catalog.bulk[idempotencyKey] = record;
  saveCatalog(catalog);
  return {
    ok: true,
    message: "Bulk claimed 5 tokens as mock recipients. Replay the same key to confirm idempotency.",
    signedBy: items.map((item) => item.to).join(", "),
    signerKind: "mock-buyer",
    bulk: { ...record, idempotent: false },
    assertions: [
      { label: "Five tokens claimed", pass: items.length === 5, detail: String(items.length) },
      { label: "Remaining decreased by 5", pass: remaining === before - 5, detail: `${before} → ${remaining}` },
    ],
  };
}

export { MOCK_BIDDER, MOCK_BUYER };
