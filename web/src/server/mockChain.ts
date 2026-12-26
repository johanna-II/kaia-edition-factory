/** In-process mock JSON-RPC matching src/mock_chain. Used when :8546 is down. */

import {
  KAIROS_CHAIN_ID,
  MOCK_AUCTION,
  MOCK_BIDDER,
  MOCK_BUYER,
  MOCK_DROP,
  MOCK_NFT,
  MOCK_OPERATOR,
} from "@/lib/accounts";
import { keccak256, selector, toHex } from "./keccak";

type Token = { owner: string; editionId: number; uri: string; approved: string };
type EditionRec = {
  maxSupply: number;
  minted: number;
  quantityPerUser: number;
  priceKaia: bigint;
  priceKrw: bigint;
  startAt: number;
  endAt: number;
  airdrop: boolean;
  coinPay: boolean;
  offchainPay: boolean;
  uri: string;
  mintedBy: Record<string, number>;
};
type AuctionRec = {
  tokenId: number;
  seller: string;
  startPrice: bigint;
  maxPrice: bigint;
  highestBid: bigint;
  highestBidder: string;
  endAt: number;
  settled: boolean;
};

function checksum(address: string): string {
  return `0x${address.toLowerCase().replace(/^0x/, "")}`;
}

function hex(value: number | bigint): string {
  return `0x${BigInt(value).toString(16)}`;
}

function parseHexOrInt(value: unknown): bigint {
  if (typeof value === "string") {
    return BigInt(value);
  }
  return BigInt(Number(value));
}

function txHash(sender: string, nonce: number, data: string): string {
  const raw = new TextEncoder().encode(`${sender}:${nonce}:${data}:${KAIROS_CHAIN_ID}`);
  return `0x${toHex(keccak256(raw))}`;
}

function mintLog(signature: string, editionId: number, account: string, tokenId: number) {
  return {
    address: MOCK_DROP,
    topics: [
      `0x${toHex(keccak256(new TextEncoder().encode(signature)))}`,
      `0x${editionId.toString(16).padStart(64, "0")}`,
      `0x${account.toLowerCase().replace(/^0x/, "").padStart(64, "0")}`,
      `0x${tokenId.toString(16).padStart(64, "0")}`,
    ],
    data: "0x",
  };
}

export class InProcessMockRpc {
  now = Math.floor(Date.now() / 1000);
  blockNumber = 1;
  balances: Record<string, bigint> = {
    [MOCK_OPERATOR]: 1000n * 10n ** 18n,
    [MOCK_BUYER]: 1000n * 10n ** 18n,
    [MOCK_BIDDER]: 1000n * 10n ** 18n,
  };
  nonces: Record<string, number> = {};
  tokens: Record<number, Token> = {};
  nextTokenId = 1;
  editions: Record<number, EditionRec> = {};
  nextEditionId = 1;
  auctions: Record<number, AuctionRec> = {};
  nextAuctionId = 1;
  usedRefs = new Set<string>();
  receipts: Record<string, Record<string, unknown>> = {};
  approvalsForAll = new Set<string>();
  scenario = "ok";
  mintTimes: number[] = [];

  handle(payload: { method?: string; params?: unknown[]; id?: number }): Record<string, unknown> {
    const method = String(payload.method || "");
    const params = payload.params || [];
    const reqId = payload.id ?? 1;
    try {
      return { jsonrpc: "2.0", id: reqId, result: this.dispatch(method, params) };
    } catch (error) {
      return {
        jsonrpc: "2.0",
        id: reqId,
        error: { code: -32000, message: error instanceof Error ? error.message : String(error) },
      };
    }
  }

  private dispatch(method: string, params: unknown[]): unknown {
    if (method === "eth_chainId") return hex(KAIROS_CHAIN_ID);
    if (method === "net_version") return String(KAIROS_CHAIN_ID);
    if (method === "eth_blockNumber") return hex(this.blockNumber);
    if (method === "eth_gasPrice") return hex(25_000_000_000);
    if (method === "eth_estimateGas") return hex(210000);
    if (method === "eth_getBalance") return hex(this.balance(String(params[0])));
    if (method === "eth_getTransactionCount") return hex(this.nonces[checksum(String(params[0]))] || 0);
    if (method === "eth_getCode") {
      const target = checksum(String(params[0]));
      return [MOCK_NFT, MOCK_DROP, MOCK_AUCTION].includes(target) ? "0x6000" : "0x";
    }
    if (method === "eth_call") {
      const tx = params[0] as { to: string; data: string };
      return this.callView(tx.to, tx.data);
    }
    if (method === "eth_getTransactionReceipt") return this.receipts[String(params[0])] ?? null;
    if (method === "eth_sendTransaction") return this.send(params[0] as Record<string, unknown>);
    if (method === "kaia_setTime") {
      this.now = Number(parseHexOrInt(params[0]));
      return true;
    }
    if (method === "kaia_setScenario") {
      this.scenario = String(params[0]);
      return true;
    }
    if (method === "kaia_credit") {
      this.credit(String(params[0]), parseHexOrInt(params[1]));
      return true;
    }
    throw new Error(`method ${method} not supported`);
  }

  private balance(address: string): bigint {
    return this.balances[checksum(address)] ?? 0n;
  }

  private credit(address: string, amount: bigint): void {
    const key = checksum(address);
    this.balances[key] = this.balance(key) + amount;
  }

  private debit(address: string, amount: bigint): void {
    const key = checksum(address);
    if (this.balance(key) < amount) {
      throw new Error("insufficient funds");
    }
    this.balances[key] = this.balance(key) - amount;
  }

  private requireOwner(tokenId: number): Token {
    const token = this.tokens[tokenId];
    if (!token) throw new Error("token missing");
    return token;
  }

  private mint(to: string, editionId: number, uri: string): number {
    const tokenId = this.nextTokenId;
    this.nextTokenId += 1;
    this.tokens[tokenId] = { owner: checksum(to), editionId, uri, approved: `0x${"00".repeat(20)}` };
    return tokenId;
  }

  private transfer(sender: string, src: string, dst: string, tokenId: number): void {
    const token = this.requireOwner(tokenId);
    const srcN = checksum(src);
    const dstN = checksum(dst);
    const senderN = checksum(sender);
    if (token.owner !== srcN) throw new Error("not owner");
    const allowed =
      senderN === srcN || token.approved === senderN || this.approvalsForAll.has(`${srcN}:${senderN}`);
    if (!allowed) throw new Error("not authorized");
    token.owner = dstN;
    token.approved = `0x${"00".repeat(20)}`;
  }

  private live(editionId: number): EditionRec {
    const edition = this.editions[editionId];
    if (!edition) throw new Error("unknown edition");
    if (this.now < edition.startAt) throw new Error("not started");
    if (edition.endAt && this.now > edition.endAt) throw new Error("ended");
    return edition;
  }

  private mintLimited(edition: EditionRec, editionId: number, to: string): number {
    if (edition.minted >= edition.maxSupply) throw new Error("sold out");
    const used = edition.mintedBy[checksum(to)] || 0;
    if (used >= edition.quantityPerUser) throw new Error("per user limit");
    if (this.scenario === "rate-limit") {
      const stamp = Date.now() / 1000;
      this.mintTimes = this.mintTimes.filter((item) => stamp - item < 1);
      if (this.mintTimes.length >= 1) throw new Error("rate limited");
      this.mintTimes.push(stamp);
    }
    edition.minted += 1;
    edition.mintedBy[checksum(to)] = used + 1;
    return this.mint(to, editionId, edition.uri);
  }

  private send(tx: Record<string, unknown>): string {
    const sender = checksum(String(tx.from));
    const nonce = this.nonces[sender] || 0;
    const data = String(tx.data || tx.input || "0x");
    let value = tx.value ?? 0;
    const amount = typeof value === "string" ? BigInt(value) : BigInt(Number(value));
    const to = checksum(String(tx.to || "0x"));
    const hash = txHash(sender, nonce, data);
    this.nonces[sender] = nonce + 1;
    try {
      if (this.scenario === "revert") throw new Error("forced revert");
      const logs = this.execute(sender, to, data, amount);
      this.receipts[hash] = {
        transactionHash: hash,
        status: "0x1",
        blockNumber: hex(this.blockNumber),
        logs,
      };
      this.blockNumber += 1;
    } catch (error) {
      this.receipts[hash] = {
        transactionHash: hash,
        status: "0x0",
        blockNumber: hex(this.blockNumber),
        logs: [],
      };
      this.blockNumber += 1;
      throw error;
    }
    return hash;
  }

  private execute(sender: string, to: string, data: string, value: bigint): Record<string, unknown>[] {
    const payload = Uint8Array.from((data.replace(/^0x/, "") || "").match(/.{1,2}/g)?.map((part) => Number.parseInt(part, 16)) || []);
    if (payload.length === 0) {
      if (value) {
        this.debit(sender, value);
        this.credit(to, value);
      }
      return [];
    }
    const sig = toHex(payload.slice(0, 4));
    const body = payload.slice(4);
    const uintAt = (index: number) => {
      const start = index * 32;
      let n = 0n;
      for (let i = 0; i < 32; i += 1) n = (n << 8n) + BigInt(body[start + i] || 0);
      return n;
    };
    const addrAt = (index: number) => {
      const start = index * 32;
      return `0x${toHex(body.slice(start + 12, start + 32))}`;
    };
    const stringAt = (index: number) => {
      const offset = Number(uintAt(index));
      let length = 0;
      for (let i = 0; i < 32; i += 1) length = (length << 8) + (body[offset + i] || 0);
      return new TextDecoder().decode(body.slice(offset + 32, offset + 32 + length));
    };

    if (to === MOCK_NFT) {
      if (sig === selector("setMinter(address)")) return [];
      if (sig === selector("approve(address,uint256)")) {
        this.requireOwner(Number(uintAt(1))).approved = addrAt(0);
        return [];
      }
      if (sig === selector("setApprovalForAll(address,bool)")) {
        this.approvalsForAll.add(`${sender}:${addrAt(0)}`);
        return [];
      }
      if (sig === selector("transferFrom(address,address,uint256)")) {
        this.transfer(sender, addrAt(0), addrAt(1), Number(uintAt(2)));
        return [];
      }
      throw new Error("unknown nft method");
    }

    if (to === MOCK_DROP) {
      if (sender !== MOCK_OPERATOR && sig === selector("createEdition(uint256,uint256,uint256,uint256,uint64,uint64,bool,bool,string)")) {
        throw new Error("not owner");
      }
      if (sig === selector("createEdition(uint256,uint256,uint256,uint256,uint64,uint64,bool,bool,string)")) {
        const editionId = this.nextEditionId;
        this.nextEditionId += 1;
        const priceKaia = uintAt(2);
        const priceKrw = uintAt(3);
        const airdrop = priceKaia === 0n && priceKrw === 0n;
        this.editions[editionId] = {
          maxSupply: Number(uintAt(0)),
          minted: 0,
          quantityPerUser: Number(uintAt(1)) || 1,
          priceKaia,
          priceKrw,
          startAt: Number(uintAt(4)),
          endAt: Number(uintAt(5)),
          airdrop,
          coinPay: airdrop ? false : uintAt(6) === 1n,
          offchainPay: airdrop ? false : uintAt(7) === 1n,
          uri: stringAt(8),
          mintedBy: {},
        };
        return [
          {
            address: MOCK_DROP,
            topics: [
              `0x${toHex(keccak256(new TextEncoder().encode("EditionCreated(uint256,uint256,uint256,uint256,bool)")))}`,
              `0x${editionId.toString(16).padStart(64, "0")}`,
            ],
            data: "0x",
          },
        ];
      }
      if (sig === selector("buy(uint256)")) {
        const editionId = Number(uintAt(0));
        const edition = this.live(editionId);
        if (edition.airdrop) throw new Error("airdrop required");
        if (!edition.coinPay || value !== edition.priceKaia) throw new Error("wrong payment");
        this.debit(sender, value);
        const tokenId = this.mintLimited(edition, editionId, sender);
        this.credit(MOCK_OPERATOR, value);
        return [mintLog("Purchased(uint256,address,uint256)", editionId, sender, tokenId)];
      }
      if (sig === selector("claimAirdrop(uint256)")) {
        const editionId = Number(uintAt(0));
        const edition = this.live(editionId);
        if (!edition.airdrop) throw new Error("not airdrop");
        const tokenId = this.mintLimited(edition, editionId, sender);
        return [mintLog("AirdropClaimed(uint256,address,uint256)", editionId, sender, tokenId)];
      }
      if (sig === selector("operatorMint(uint256,address)")) {
        if (sender !== MOCK_OPERATOR) throw new Error("not owner");
        const editionId = Number(uintAt(0));
        const tokenId = this.mintLimited(this.live(editionId), editionId, addrAt(1));
        return [mintLog("OffchainMinted(uint256,address,uint256,bytes32)", editionId, addrAt(1), tokenId)];
      }
      if (sig === selector("mintPaid(uint256,address,bytes32)")) {
        if (sender !== MOCK_OPERATOR) throw new Error("not owner");
        const editionId = Number(uintAt(0));
        const edition = this.live(editionId);
        if (!edition.offchainPay) throw new Error("offchain not allowed");
        const ref = `0x${toHex(body.slice(64, 96))}`;
        if (this.usedRefs.has(ref)) throw new Error("payment ref used");
        this.usedRefs.add(ref);
        const tokenId = this.mintLimited(edition, editionId, addrAt(1));
        return [mintLog("OffchainMinted(uint256,address,uint256,bytes32)", editionId, addrAt(1), tokenId)];
      }
      throw new Error("unknown drop method");
    }

    if (to === MOCK_AUCTION) {
      if (sig === selector("createAuction(uint256,uint256,uint256,uint64)")) {
        const tokenId = Number(uintAt(0));
        const token = this.requireOwner(tokenId);
        if (token.owner !== sender) throw new Error("not seller");
        this.transfer(sender, sender, MOCK_AUCTION, tokenId);
        const auctionId = this.nextAuctionId;
        this.nextAuctionId += 1;
        this.auctions[auctionId] = {
          tokenId,
          seller: sender,
          startPrice: uintAt(1),
          maxPrice: uintAt(2),
          highestBid: 0n,
          highestBidder: "",
          endAt: Number(uintAt(3)),
          settled: false,
        };
        return [{ address: MOCK_AUCTION, data: `0x${auctionId.toString(16)}`, topics: [] }];
      }
      if (sig === selector("bid(uint256)")) {
        const auctionId = Number(uintAt(0));
        const auction = this.auctions[auctionId];
        if (!auction) throw new Error("unknown auction");
        if (auction.settled) throw new Error("already settled");
        if (this.now > auction.endAt) throw new Error("auction closed");
        const floor = auction.highestBid === 0n ? auction.startPrice : auction.highestBid + 1n;
        if (value < floor) throw new Error("bid too low");
        if (auction.maxPrice && value > auction.maxPrice) throw new Error("bid too high");
        this.debit(sender, value);
        const previous = auction.highestBidder;
        const previousBid = auction.highestBid;
        auction.highestBid = value;
        auction.highestBidder = sender;
        if (previous) this.credit(previous, previousBid);
        if (auction.maxPrice && value === auction.maxPrice) this.settleAuction(auction);
        return [];
      }
      if (sig === selector("settle(uint256)")) {
        const auction = this.auctions[Number(uintAt(0))];
        if (!auction) throw new Error("unknown auction");
        if (auction.settled) throw new Error("already settled");
        if (this.now <= auction.endAt) throw new Error("auction open");
        this.settleAuction(auction);
        return [];
      }
      throw new Error("unknown auction method");
    }

    throw new Error("unknown contract");
  }

  private settleAuction(auction: AuctionRec): void {
    auction.settled = true;
    if (!auction.highestBidder) {
      this.transfer(MOCK_AUCTION, MOCK_AUCTION, auction.seller, auction.tokenId);
      return;
    }
    this.transfer(MOCK_AUCTION, MOCK_AUCTION, auction.highestBidder, auction.tokenId);
    this.credit(auction.seller, auction.highestBid);
  }

  private callView(to: string, data: string): string {
    const target = checksum(to);
    const payload = Uint8Array.from((data.replace(/^0x/, "") || "").match(/.{1,2}/g)?.map((part) => Number.parseInt(part, 16)) || []);
    const sig = toHex(payload.slice(0, 4));
    const body = payload.slice(4);
    const word = (index: number) => {
      let n = 0n;
      for (let i = 0; i < 32; i += 1) n = (n << 8n) + BigInt(body[index * 32 + i] || 0);
      return n;
    };
    if (target === MOCK_NFT) {
      if (sig === selector("ownerOf(uint256)")) {
        const owner = this.requireOwner(Number(word(0))).owner;
        return `0x${owner.replace(/^0x/, "").padStart(64, "0")}`;
      }
      if (sig === selector("tokenURI(uint256)")) {
        const uri = new TextEncoder().encode(this.requireOwner(Number(word(0))).uri);
        const padded = new Uint8Array(Math.ceil(uri.length / 32) * 32);
        padded.set(uri);
        return `0x${(32).toString(16).padStart(64, "0")}${uri.length.toString(16).padStart(64, "0")}${toHex(padded)}`;
      }
      if (sig === selector("balanceOf(address)")) {
        const owner = `0x${toHex(body.slice(12, 32))}`;
        const count = Object.values(this.tokens).filter((token) => token.owner === checksum(owner)).length;
        return `0x${count.toString(16).padStart(64, "0")}`;
      }
    }
    if (target === MOCK_DROP && sig === selector("remaining(uint256)")) {
      const edition = this.editions[Number(word(0))];
      if (!edition) throw new Error("unknown edition");
      return `0x${(edition.maxSupply - edition.minted).toString(16).padStart(64, "0")}`;
    }
    if (target === MOCK_AUCTION && sig === selector("auctions(uint256)")) {
      const auction = this.auctions[Number(word(0))];
      if (!auction) throw new Error("unknown auction");
      const words = [
        BigInt(auction.tokenId),
        BigInt(auction.seller),
        auction.startPrice,
        auction.maxPrice,
        auction.highestBid,
        BigInt(auction.highestBidder || "0x0"),
        BigInt(auction.endAt),
        auction.settled ? 1n : 0n,
        1n,
      ];
      return `0x${words.map((item) => item.toString(16).padStart(64, "0")).join("")}`;
    }
    throw new Error("unknown view");
  }
}

const globalRpc = globalThis as typeof globalThis & { __kaiaInProcessRpc?: InProcessMockRpc };

export function getInProcessRpc(): InProcessMockRpc {
  if (!globalRpc.__kaiaInProcessRpc) {
    globalRpc.__kaiaInProcessRpc = new InProcessMockRpc();
  }
  return globalRpc.__kaiaInProcessRpc;
}
