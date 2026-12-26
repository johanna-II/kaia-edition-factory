import type { Auction, Edition, MockState } from "./types";

const KEY = "kaia-edition-mock";
let cachedRaw = "";
let cachedState: MockState | null = null;
const EMPTY: MockState = {
  editions: [],
  tokens: [],
  auctions: [],
  nextEditionId: 1,
  nextTokenId: 1,
  nextAuctionId: 1,
};

export function loadState(): MockState {
  if (typeof window === "undefined") {
    return EMPTY;
  }
  const raw = window.localStorage.getItem(KEY) ?? "";
  if (cachedState && raw === cachedRaw) {
    return cachedState;
  }
  cachedRaw = raw;
  cachedState = raw ? cloneState(JSON.parse(raw) as MockState) : cloneState(EMPTY);
  return cachedState;
}

export function getServerState(): MockState {
  return EMPTY;
}

function cloneState(state: MockState): MockState {
  return {
    editions: state.editions.map((edition) => ({ ...edition })),
    tokens: state.tokens.map((token) => ({ ...token })),
    auctions: state.auctions.map((auction) => ({ ...auction })),
    nextEditionId: state.nextEditionId,
    nextTokenId: state.nextTokenId,
    nextAuctionId: state.nextAuctionId,
  };
}

export function saveState(state: MockState): void {
  const next = cloneState(state);
  const raw = JSON.stringify(next);
  window.localStorage.setItem(KEY, raw);
  cachedRaw = raw;
  cachedState = next;
  window.dispatchEvent(new Event("kaia-mock"));
}

export function subscribeMock(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("kaia-mock", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("kaia-mock", onStoreChange);
  };
}

export function createEdition(input: Omit<Edition, "id" | "minted" | "airdrop">): Edition {
  const state = loadState();
  const edition: Edition = {
    ...input,
    id: state.nextEditionId,
    minted: 0,
    airdrop: input.kind !== "auction" && input.coin === 0 && input.krw === 0,
  };
  state.editions.push(edition);
  state.nextEditionId += 1;
  saveState(state);
  return edition;
}

export function mint(editionId: number, owner: string): number {
  const state = loadState();
  const edition = state.editions.find((item) => item.id === editionId);
  if (!edition) {
    throw new Error("unknown edition");
  }
  if (edition.minted >= edition.totalSupply) {
    throw new Error("sold out");
  }
  const owned = state.tokens.filter((token) => token.editionId === editionId && token.owner === owner).length;
  if (owned >= edition.quantityPerUser) {
    throw new Error("per user limit");
  }
  const tokenId = state.nextTokenId;
  state.nextTokenId += 1;
  edition.minted += 1;
  state.tokens.push({ id: tokenId, editionId, owner });
  saveState(state);
  return tokenId;
}

export function createAuction(tokenId: number, seller: string, startPrice: number, maxPrice: number): Auction {
  const state = loadState();
  const token = state.tokens.find((item) => item.id === tokenId);
  if (!token || token.owner !== seller) {
    throw new Error("not seller");
  }
  token.owner = "escrow";
  const auction: Auction = {
    id: state.nextAuctionId,
    tokenId,
    seller,
    startPrice,
    maxPrice,
    highestBid: 0,
    highestBidder: "",
    endAt: Date.now() + 60_000,
    settled: false,
  };
  state.nextAuctionId += 1;
  state.auctions.push(auction);
  saveState(state);
  return auction;
}

export function bid(auctionId: number, bidder: string, amount: number): void {
  const state = loadState();
  const auction = state.auctions.find((item) => item.id === auctionId);
  if (!auction || auction.settled) {
    throw new Error("auction closed");
  }
  const floor = auction.highestBid === 0 ? auction.startPrice : auction.highestBid + 1;
  if (amount < floor) {
    throw new Error("bid too low");
  }
  if (auction.maxPrice && amount > auction.maxPrice) {
    throw new Error("bid too high");
  }
  auction.highestBid = amount;
  auction.highestBidder = bidder;
  saveState(state);
}

export function settle(auctionId: number): void {
  const state = loadState();
  const auction = state.auctions.find((item) => item.id === auctionId);
  if (!auction || auction.settled) {
    throw new Error("already settled");
  }
  const token = state.tokens.find((item) => item.id === auction.tokenId);
  if (!token) {
    throw new Error("token missing");
  }
  token.owner = auction.highestBidder || auction.seller;
  auction.settled = true;
  saveState(state);
}

export function claimUrl(editionId: number, intalk: boolean): { ios: string; aos: string } {
  const origin = typeof window === "undefined" ? "http://127.0.0.1:3000" : window.location.origin;
  const path = `/claim/${editionId}${intalk ? "?intalk_only=true" : ""}`;
  const ios = `${origin}${path}`;
  return { ios, aos: ios };
}
