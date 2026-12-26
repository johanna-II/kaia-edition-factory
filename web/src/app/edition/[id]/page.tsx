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
    return (
      <div className="container-wide py-6">
        <section className="panel px-6 py-14 text-center">
          <p className="font-serif text-xl text-fg">Edition not found.</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-fg-secondary">Create one on the home page.</p>
          <Link href="/" className="link mt-4 inline-block text-sm">
            Back to editions
          </Link>
        </section>
      </div>
    );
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
    <div className="container-wide space-y-4 py-6">
      <Link href="/" className="link text-sm">
        back
      </Link>
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">§ Edition {edition.id}</p>
          <h1 className="mt-1 text-3xl md:text-4xl">{edition.title}</h1>
          <p className="mt-2 text-sm text-fg-secondary">
            supply <span className="num">{edition.minted}/{edition.totalSupply}</span>
            {" · "}per user <span className="num">{edition.quantityPerUser}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="badge-neutral">{edition.kind}</span>
          <span className={edition.airdrop ? "badge-accent" : "badge-neutral"}>{edition.airdrop ? "airdrop" : "sale"}</span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        <section className="panel lg:col-span-5">
          <div className="panel-header">
            <h2 className="text-lg">Fixture</h2>
          </div>
          <div className="space-y-3 p-4">
            <Image
              src="/fixtures/images/main.png"
              alt="edition fixture"
              width={192}
              height={192}
              className="rounded-md border border-line object-cover"
            />
            {edition.video ? <video className="w-full max-w-md rounded-md border border-line" controls src="/fixtures/video/clip.mp4" /> : null}
          </div>
        </section>

        <section className="panel lg:col-span-7">
          <div className="panel-header">
            <h2 className="text-lg">Actions</h2>
          </div>
          <div className="space-y-4 p-4">
            {edition.airdrop ? (
              <div className="space-y-2 text-sm">
                <p>
                  iOS claim: <span className="font-mono text-[13px]">{urls.ios}</span>
                </p>
                <p>
                  AOS claim: <span className="font-mono text-[13px]">{urls.aos}</span>
                </p>
                <Link className="link" href={`/claim/${editionId}${edition.intalk ? "?intalk_only=true" : ""}`}>
                  open claim page
                </Link>
              </div>
            ) : edition.kind === "auction" ? (
              <button className="btn-primary" onClick={onAuction} type="button">
                Mint and open auction
              </button>
            ) : (
              <button className="btn-primary" onClick={onBuy} type="button">
                {edition.coin > 0 ? "Buy with wallet" : "Confirm simulated KRW and mint"}
              </button>
            )}

            {auctions.map((auction) => (
              <div key={auction.id} className="rounded-md border border-line bg-sunken p-3 text-sm">
                <p>
                  auction <span className="font-mono">#{auction.id}</span> high{" "}
                  <span className="num">{auction.highestBid}</span> by {auction.highestBidder || "-"}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    className="btn-secondary btn-sm"
                    type="button"
                    onClick={() => {
                      bid(auction.id, "bidder-2", (auction.highestBid || auction.startPrice) + 1);
                      refresh("bid placed");
                    }}
                  >
                    bid
                  </button>
                  <button
                    className="btn-secondary btn-sm"
                    type="button"
                    onClick={() => {
                      settle(auction.id);
                      refresh("settled");
                    }}
                  >
                    settle
                  </button>
                </div>
              </div>
            ))}
            {message ? <p className="text-sm text-fg-secondary">{message}</p> : null}
          </div>
        </section>
      </div>
    </div>
  );
}
