import type { EditionKind, PayMethod } from "./types";

export type SignerKind = "mock-buyer" | "mock-bidder" | "wallet";

export interface CatalogEdition {
  id: number;
  kind: EditionKind;
  title: string;
  totalSupply: number;
  quantityPerUser: number;
  coin: number;
  krw: number;
  airdrop: boolean;
  video: boolean;
  offline: boolean;
  intalk: boolean;
  pay: PayMethod;
  auctionStartPrice: number;
  auctionMaxPrice: number;
  uri: string;
  fixture: string;
  auctionId: number | null;
  tokenIds: number[];
}

export interface PaymentOrder {
  orderId: string;
  editionId: number;
  buyer: string;
  method: string;
  amountKrw: number;
  status: "pending_offchain" | "paid" | "minted";
  paymentRef: string;
  tokenId: number | null;
}

export interface BulkRecord {
  key: string;
  editionId: number;
  count: number;
  items: { index: number; tokenId: number; to: string }[];
  remaining: number;
}

export interface ActionResult {
  ok: boolean;
  message: string;
  signedBy: string;
  signerKind: SignerKind | "mock-operator";
  assertions: { label: string; pass: boolean; detail: string }[];
  tokenId?: number;
  auctionId?: number;
  order?: PaymentOrder;
  bulk?: BulkRecord & { idempotent: boolean };
}

export interface FactorySnapshot {
  backend: "python-8546" | "in-process";
  chainId: number;
  editions: Array<CatalogEdition & { remaining: number; minted: number }>;
  orders: PaymentOrder[];
  auctions: Array<{
    id: number;
    editionId: number;
    tokenId: number;
    seller: string;
    startPriceKaia: string;
    maxPriceKaia: string;
    highestBidKaia: string;
    highestBidder: string;
    endAt: number;
    settled: boolean;
  }>;
  now: number;
}
