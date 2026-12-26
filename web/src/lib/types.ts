export type PayMethod = "coinmobile" | "coinbank" | "mobile" | "bank" | "";

export type EditionKind = "eth" | "auction";

export interface Edition {
  id: number;
  kind: EditionKind;
  title: string;
  totalSupply: number;
  minted: number;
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
}

export interface Auction {
  id: number;
  tokenId: number;
  seller: string;
  startPrice: number;
  maxPrice: number;
  highestBid: number;
  highestBidder: string;
  endAt: number;
  settled: boolean;
}

export interface MockState {
  editions: Edition[];
  tokens: { id: number; editionId: number; owner: string }[];
  auctions: Auction[];
  nextEditionId: number;
  nextTokenId: number;
  nextAuctionId: number;
}
