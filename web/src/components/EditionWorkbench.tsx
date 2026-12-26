"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import ActionResultView from "@/components/ActionResult";
import SignerBar from "@/components/SignerBar";
import { hasHangul, shortAddress } from "@/lib/accounts";
import { claimUrl, readOrigin, subscribeOrigin } from "@/lib/claimUrl";
import { factoryAction, loadFactory } from "@/lib/factoryClient";
import type { ActionResult, FactorySnapshot } from "@/lib/factoryTypes";
import { DEFAULT_SIGNER, readSigner, subscribeSigner } from "@/lib/signer";

export default function EditionWorkbench({ initialOrigin }: { initialOrigin: string }) {
  const params = useParams<{ id: string }>();
  const editionId = Number(params.id);
  const signer = useSyncExternalStore(subscribeSigner, readSigner, () => DEFAULT_SIGNER);
  const [snapshot, setSnapshot] = useState<FactorySnapshot | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [error, setError] = useState("");
  const origin = useSyncExternalStore(subscribeOrigin, readOrigin, () => initialOrigin);
  const [bidOverride, setBidOverride] = useState<number | null>(null);

  async function refresh() {
    setSnapshot(await loadFactory());
  }

  useEffect(() => {
    let cancelled = false;
    loadFactory()
      .then((next) => {
        if (!cancelled) setSnapshot(next);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "factory unavailable");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const edition = snapshot?.editions.find((item) => item.id === editionId);
  const orders = snapshot?.orders.filter((item) => item.editionId === editionId) ?? [];
  const auctions = snapshot?.auctions.filter((item) => item.editionId === editionId) ?? [];

  async function run(action: string, payload: Record<string, unknown>) {
    setError("");
    try {
      const next = await factoryAction(action, payload, signer);
      setResult(next);
      setBidOverride(null);
      await refresh();
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "action failed");
    }
  }

  if (!snapshot) {
    return (
      <div className="container-wide py-6">
        <p className="text-sm text-fg-secondary">Loading workbench…</p>
        {error ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  if (!edition) {
    return (
      <div className="container-wide py-6">
        <section className="panel px-6 py-14 text-center">
          <p className="font-serif text-xl text-fg">Edition not found.</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-fg-secondary">Open a seeded fixture from the home page.</p>
          <Link href="/" className="link mt-4 inline-block text-sm">
            Back to editions
          </Link>
        </section>
      </div>
    );
  }

  const urls = claimUrl(editionId, edition.intalk, origin);
  const openAuction = auctions.find((item) => !item.settled);
  const defaultBid = openAuction
    ? Number(openAuction.highestBidKaia) > 0
      ? Math.floor(Number(openAuction.highestBidKaia)) + 1
      : Math.max(1, Math.floor(Number(openAuction.startPriceKaia)))
    : 1;
  const bidAmount = bidOverride ?? defaultBid;
  const paymentPath = edition.airdrop
    ? "Airdrop claim"
    : edition.kind === "auction"
      ? "Auction bid"
      : edition.krw > 0 && edition.coin === 0
        ? `Off-chain KRW (${edition.pay || "bank"})`
        : edition.coin > 0
          ? "KAIA wallet purchase"
          : "Unpriced";

  return (
    <div className="container-wide space-y-4 py-6">
      <Link href="/" className="link text-sm">
        back
      </Link>
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">§ Edition {edition.id}</p>
          <h1 className="mt-1 text-3xl md:text-4xl" lang={hasHangul(edition.title) ? "ko" : undefined}>
            {edition.title}
          </h1>
          <p className="mt-2 text-sm text-fg-secondary">
            remaining <span className="num">{edition.remaining}/{edition.totalSupply}</span>
            {" · "}limit per account <span className="num">{edition.quantityPerUser}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="badge-neutral">{edition.kind}</span>
          <span className={edition.airdrop ? "badge-accent" : "badge-neutral"}>
            {edition.airdrop ? "airdrop" : edition.kind === "auction" ? "auction" : "sale"}
          </span>
        </div>
      </section>

      <SignerBar onError={setError} />

      <div className="grid gap-4 lg:grid-cols-12">
        <section className="panel lg:col-span-5">
          <div className="panel-header">
            <h2 className="text-lg">Metadata</h2>
          </div>
          <div className="space-y-3 p-4 text-sm">
            <Image
              src="/fixtures/images/main.png"
              alt={`${edition.title} fixture artwork`}
              width={192}
              height={192}
              className="rounded-md border border-line object-cover"
            />
            {edition.video ? (
              <video
                className="h-auto w-full max-w-full rounded-md border border-line sm:max-w-md"
                controls
                src="/fixtures/video/clip.mp4"
                aria-label={`${edition.title} mock fixture video`}
              />
            ) : null}
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <dt className="text-fg-muted">Supply</dt>
              <dd className="num">{edition.totalSupply}</dd>
              <dt className="text-fg-muted">Remaining</dt>
              <dd className="num">{edition.remaining}</dd>
              <dt className="text-fg-muted">Per-account limit</dt>
              <dd className="num">{edition.quantityPerUser}</dd>
              <dt className="text-fg-muted">Payment path</dt>
              <dd>{paymentPath}</dd>
              <dt className="text-fg-muted">KAIA price</dt>
              <dd className="num">{edition.coin}</dd>
              <dt className="text-fg-muted">KRW price</dt>
              <dd className="num">{edition.krw}</dd>
              {edition.kind === "auction" ? (
                <>
                  <dt className="text-fg-muted">Auction start</dt>
                  <dd className="num">{edition.auctionStartPrice} KAIA</dd>
                  <dt className="text-fg-muted">Auction max</dt>
                  <dd className="num">{edition.auctionMaxPrice} KAIA</dd>
                </>
              ) : null}
              <dt className="text-fg-muted">Token URI</dt>
              <dd className="break-all font-mono text-[12px]">{edition.uri}</dd>
            </dl>
          </div>
        </section>

        <section className="panel lg:col-span-7">
          <div className="panel-header">
            <h2 className="text-lg">Workbench</h2>
          </div>
          <div className="space-y-4 p-4">
            {edition.airdrop ? (
              <div className="space-y-3 text-sm">
                <p>
                  iOS claim URL: <span className="break-all font-mono text-[13px]">{urls.ios}</span>
                </p>
                <p>
                  Android claim URL: <span className="break-all font-mono text-[13px]">{urls.aos}</span>
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/qr?data=${encodeURIComponent(urls.aos)}`}
                  alt={`QR code for the claim URL ${urls.aos}`}
                  width={192}
                  height={192}
                  className="rounded-md border border-line bg-raised"
                />
                <div className="flex flex-wrap gap-2">
                  <Link className="btn-secondary" href={`/claim/${editionId}${edition.intalk ? "?intalk_only=true" : ""}`}>
                    Open claim page
                  </Link>
                  {edition.fixture === "bulk" ? (
                    <>
                      <button className="btn-primary" type="button" onClick={() => run("bulk", { editionId, idempotencyKey: "demo-bulk" })}>
                        Run bulk claim of 5
                      </button>
                      <button className="btn-secondary" type="button" onClick={() => run("bulk", { editionId, idempotencyKey: "demo-bulk" })}>
                        Replay idempotency key
                      </button>
                    </>
                  ) : (
                    <button className="btn-primary" type="button" onClick={() => run("claim", { editionId })}>
                      {signer.kind === "wallet" ? "Claim as connected wallet" : `Claim as ${signer.label}`}
                    </button>
                  )}
                </div>
              </div>
            ) : null}

            {edition.kind === "eth" && edition.coin > 0 ? (
              <button className="btn-primary" type="button" onClick={() => run("buy", { editionId })}>
                {signer.kind === "wallet" ? "Buy as connected wallet" : `Buy as ${signer.label}`}
              </button>
            ) : null}

            {edition.krw > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-fg-secondary">
                  KRW is simulated off-chain: pending_offchain → paid → operator mint. The buyer does not
                  sign the mint.
                </p>
                <button className="btn-primary" type="button" onClick={() => run("krw-start", { editionId })}>
                  Start KRW order
                </button>
                {orders.map((order) => (
                  <div key={order.orderId} className="rounded-md border border-line bg-sunken p-3 text-sm">
                    <p>
                      {order.orderId} · {order.status} · {order.amountKrw} KRW · buyer{" "}
                      <span className="font-mono">{shortAddress(order.buyer)}</span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        className="btn-secondary btn-sm"
                        type="button"
                        onClick={() => run("krw-confirm", { orderId: order.orderId })}
                        disabled={order.status !== "pending_offchain"}
                      >
                        Confirm simulated payment
                      </button>
                      <button
                        className="btn-secondary btn-sm"
                        type="button"
                        onClick={() => run("krw-mint", { orderId: order.orderId })}
                        disabled={order.status !== "paid"}
                      >
                        Mint after paid
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {edition.kind === "auction" ? (
              <div className="space-y-3">
                {auctions.length === 0 ? (
                  <button className="btn-primary" type="button" onClick={() => run("open-auction", { editionId })}>
                    Mint inventory and open auction
                  </button>
                ) : null}
                {auctions.map((auction) => (
                  <div key={auction.id} className="rounded-md border border-line bg-sunken p-3 text-sm">
                    <p>
                      Auction <span className="font-mono">#{auction.id}</span>
                      {auction.settled ? " · settled" : " · open"}
                    </p>
                    <p className="mt-1 text-fg-secondary">
                      start <span className="num">{auction.startPriceKaia}</span> KAIA · max{" "}
                      <span className="num">{auction.maxPriceKaia}</span> KAIA · high{" "}
                      <span className="num">{auction.highestBidKaia}</span> by{" "}
                      {auction.highestBidder ? shortAddress(auction.highestBidder) : "—"}
                    </p>
                    {!auction.settled ? (
                      <div className="mt-2 flex flex-wrap items-end gap-2">
                        <div>
                          <label htmlFor={`bid-${auction.id}`} className="field-label">
                            Bid amount (KAIA)
                          </label>
                          <input
                            id={`bid-${auction.id}`}
                            className="field field-mono"
                            type="number"
                            min={1}
                            value={bidAmount}
                            onChange={(event) => setBidOverride(Number(event.target.value))}
                          />
                        </div>
                        <button
                          className="btn-secondary"
                          type="button"
                          onClick={() => run("bid", { auctionId: auction.id, amountKaia: bidAmount })}
                        >
                          {signer.kind === "wallet" ? "Bid as connected wallet" : `Bid as ${signer.label}`}
                        </button>
                        <button className="btn-secondary" type="button" onClick={() => run("settle", { auctionId: auction.id })}>
                          Settle auction
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}

            <ActionResultView result={result} error={error || ""} />
          </div>
        </section>
      </div>
    </div>
  );
}
