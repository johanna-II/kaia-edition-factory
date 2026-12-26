"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import {
  bid,
  claimUrl,
  createAuction,
  getServerState,
  loadState,
  mint,
  settle,
  subscribeMock,
} from "@/lib/mockStore";

export default function EditionPage() {
  const params = useParams<{ id: string }>();
  const editionId = Number(params.id);
  const [message, setMessage] = useState("");
  const state = useSyncExternalStore(subscribeMock, loadState, getServerState);
  const edition = state.editions.find((item) => item.id === editionId);
  const wallet = "mock-wallet";

  if (!edition) {
    return <p>Edition not found. Create one on the home page.</p>;
  }

  function refresh(text: string) {
    setMessage(text);
  }

  function onBuy() {
    try {
      if (edition!.krw > 0 && edition!.coin === 0) {
        refresh("KRW payment simulated as confirmed; mock mint recorded.");
      }
      const token = mint(editionId, wallet);
      refresh(`minted token ${token}`);
    } catch (err) {
      refresh(err instanceof Error ? err.message : "buy failed");
    }
  }

  function onAuction() {
    try {
      const token = mint(editionId, wallet);
      const auction = createAuction(token, wallet, edition!.auctionStartPrice, edition!.auctionMaxPrice);
      refresh(`auction ${auction.id} opened with token ${token}`);
    } catch (err) {
      refresh(err instanceof Error ? err.message : "auction failed");
    }
  }

  const urls = claimUrl(editionId, edition.intalk);
  const auctions = state.auctions.filter((item) =>
    state.tokens.some((token) => token.id === item.tokenId && token.editionId === editionId),
  );

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm underline">
        back
      </Link>
      <h1 className="text-2xl font-semibold">{edition.title}</h1>
      <Image src="/fixtures/images/main.png" alt="edition fixture" width={192} height={192} className="rounded object-cover" />
      {edition.video ? (
        <video className="w-full max-w-md" controls src="/fixtures/video/clip.mp4" />
      ) : null}
      <p className="text-sm">
        supply {edition.minted}/{edition.totalSupply} · per user {edition.quantityPerUser}
      </p>
      {edition.airdrop ? (
        <div className="rounded border bg-white p-3 text-sm">
          <p>iOS claim: {urls.ios}</p>
          <p>AOS claim: {urls.aos}</p>
          <Link className="underline" href={`/claim/${editionId}${edition.intalk ? "?intalk_only=true" : ""}`}>
            open claim page
          </Link>
        </div>
      ) : edition.kind === "auction" ? (
        <button className="rounded bg-stone-900 px-3 py-2 text-white" onClick={onAuction} type="button">
          Mint and open auction
        </button>
      ) : (
        <button className="rounded bg-stone-900 px-3 py-2 text-white" onClick={onBuy} type="button">
          {edition.coin > 0 ? "Buy with wallet" : "Confirm simulated KRW and mint"}
        </button>
      )}
      {auctions.map((auction) => (
        <div key={auction.id} className="rounded border bg-white p-3 text-sm">
          <p>
            auction #{auction.id} high {auction.highestBid} by {auction.highestBidder || "-"}
          </p>
          <button
            className="mr-2 underline"
            type="button"
            onClick={() => {
              bid(auction.id, "bidder-2", (auction.highestBid || auction.startPrice) + 1);
              refresh("bid placed");
            }}
          >
            bid
          </button>
          <button
            className="underline"
            type="button"
            onClick={() => {
              settle(auction.id);
              refresh("settled");
            }}
          >
            settle
          </button>
        </div>
      ))}
      {message ? <p>{message}</p> : null}
    </div>
  );
}
