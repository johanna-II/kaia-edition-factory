"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import SignerBar from "@/components/SignerBar";
import { hasHangul } from "@/lib/accounts";
import { factoryAction, loadFactory } from "@/lib/factoryClient";
import type { FactorySnapshot } from "@/lib/factoryTypes";
import type { EditionKind, PayMethod } from "@/lib/types";

const FIXTURE_COPY: Record<string, string> = {
  "coin-buy": "KAIA coin purchase",
  "video-qr-claim": "Video airdrop with QR claim",
  "krw-offchain": "KRW pending → paid → mint",
  auction: "Auction bid and settle",
  bulk: "Bulk claim with idempotent replay",
};

export default function HomePage() {
  const [snapshot, setSnapshot] = useState<FactorySnapshot | null>(null);
  const [kind, setKind] = useState<EditionKind>("eth");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const data = new FormData(event.currentTarget);
    try {
      const result = await factoryAction("create", {
        kind,
        title: String(data.get("title") || "untitled"),
        totalSupply: Number(data.get("totalSupply") || 1),
        quantityPerUser: Number(data.get("quantityPerUser") || 1),
        coin: Number(data.get("coin") || 0),
        krw: Number(data.get("krw") || 0),
        video: data.get("video") === "on",
        offline: data.get("offline") === "on",
        intalk: data.get("intalk") === "on",
        pay: String(data.get("pay") || "") as PayMethod,
        auctionStartPrice: Number(data.get("auctionStartPrice") || 1),
        auctionMaxPrice: Number(data.get("auctionMaxPrice") || 100000),
      });
      setNotice(result.message);
      if (result.snapshot) setSnapshot(result.snapshot);
      else await refresh();
      event.currentTarget.reset();
      setKind("eth");
    } catch (err) {
      setError(err instanceof Error ? err.message : "create failed");
    }
  }

  const editions = snapshot?.editions ?? [];

  return (
    <div className="container-wide space-y-4 py-6">
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">§ Editions</p>
          <h1 className="mt-1 text-3xl md:text-4xl">Edition test factory</h1>
          <p className="mt-2 max-w-2xl break-words text-sm text-fg-secondary">
            Five mock fixtures are ready: coin purchase, video QR claim, KRW off-chain mint, auction,
            and bulk replay. Purchases, claims, and bids go through the mock JSON-RPC. Operator keys
            never ship to the browser. Stack, architecture, and test strategy are on{" "}
            <Link href="/docs" className="link">
              Docs
            </Link>
            ; collected inventory and the Kairos probe are on{" "}
            <Link href="/quality" className="link">
              Quality
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="badge-neutral">kairos 1001</span>
          <span className="badge-neutral">{editions.length} editions</span>
          <span className="badge-accent">mock</span>
          {snapshot ? <span className="badge-neutral">{snapshot.backend}</span> : null}
        </div>
      </section>

      <SignerBar onError={setError} />

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="text-sm text-fg-secondary" aria-live="polite">
          {notice}
        </p>
      ) : null}

      {!snapshot ? (
        <section className="panel px-6 py-10 text-center">
          <p className="text-sm text-fg-secondary">Loading mock fixtures…</p>
        </section>
      ) : (
        <ul className="space-y-3">
          {editions.map((edition) => (
            <li key={edition.id} className="panel">
              <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="min-w-0 text-lg" lang={hasHangul(edition.title) ? "ko" : undefined}>
                  <span className="font-mono text-[13px] text-fg-muted">#{edition.id}</span> {edition.title}
                </h2>
                <Link className="link text-sm" href={`/edition/${edition.id}`}>
                  Open workbench
                </Link>
              </div>
              <p className="break-words px-4 py-3 text-sm text-fg-secondary">
                <span className="badge-neutral mr-2">{edition.kind}</span>
                {FIXTURE_COPY[edition.fixture] || "Custom edition"}
                {" · "}remaining <span className="num">{edition.remaining}/{edition.totalSupply}</span>
                {" · "}KAIA <span className="num">{edition.coin}</span>
                {" · "}KRW <span className="num">{edition.krw}</span>
                {" · "}
                {edition.airdrop ? "airdrop" : edition.kind === "auction" ? "auction" : "sale"}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form className="panel" onSubmit={onCreate}>
        <div className="panel-header">
          <h2 className="text-lg">Create mock edition</h2>
          <span className="font-mono text-[11px] text-fg-muted">mock JSON-RPC</span>
        </div>
        <div className="grid gap-3 p-4 md:grid-cols-2">
          <div>
            <label htmlFor="kind" className="field-label">
              Edition kind
            </label>
            <select
              id="kind"
              name="kind"
              className="field"
              value={kind}
              onChange={(event) => setKind(event.target.value as EditionKind)}
            >
              <option value="eth">Standard edition</option>
              <option value="auction">Auction edition</option>
            </select>
          </div>
          <div>
            <label htmlFor="title" className="field-label">
              Title
            </label>
            <input id="title" name="title" className="field" defaultValue="Create test" />
          </div>
          <div>
            <label htmlFor="totalSupply" className="field-label">
              Total supply
            </label>
            <input id="totalSupply" name="totalSupply" type="number" className="field field-mono" defaultValue={5} />
          </div>
          <div>
            <label htmlFor="quantityPerUser" className="field-label">
              Limit per account
            </label>
            <input id="quantityPerUser" name="quantityPerUser" type="number" className="field field-mono" defaultValue={1} />
          </div>
          <div>
            <label htmlFor="coin" className="field-label">
              KAIA price
            </label>
            <input id="coin" name="coin" type="number" className="field field-mono" defaultValue={0} />
          </div>
          <div>
            <label htmlFor="krw" className="field-label">
              KRW price
            </label>
            <input id="krw" name="krw" type="number" className="field field-mono" defaultValue={0} />
          </div>
          <div>
            <label htmlFor="pay" className="field-label">
              Payment path
            </label>
            <select id="pay" name="pay" className="field">
              <option value="">Automatic from prices</option>
              <option value="coinmobile">KAIA and mobile</option>
              <option value="coinbank">KAIA and bank</option>
              <option value="mobile">Mobile</option>
              <option value="bank">Bank</option>
            </select>
          </div>
          {kind === "auction" ? (
            <>
              <div>
                <label htmlFor="auctionStartPrice" className="field-label">
                  Auction start price (KAIA)
                </label>
                <input id="auctionStartPrice" name="auctionStartPrice" type="number" className="field field-mono" defaultValue={1} />
              </div>
              <div>
                <label htmlFor="auctionMaxPrice" className="field-label">
                  Auction max price (KAIA)
                </label>
                <input id="auctionMaxPrice" name="auctionMaxPrice" type="number" className="field field-mono" defaultValue={100000} />
              </div>
            </>
          ) : null}
          <div className="flex flex-wrap items-center gap-4 md:col-span-2">
            <label className="flex items-center gap-2 text-sm text-fg-secondary">
              <input name="video" type="checkbox" className="h-4 w-4 accent-[var(--accent)]" /> Attach video fixture
            </label>
            <label className="flex items-center gap-2 text-sm text-fg-secondary">
              <input name="offline" type="checkbox" className="h-4 w-4 accent-[var(--accent)]" /> Offline drop
            </label>
            <label className="flex items-center gap-2 text-sm text-fg-secondary">
              <input name="intalk" type="checkbox" className="h-4 w-4 accent-[var(--accent)]" /> Intalk-only claim
            </label>
          </div>
          <div className="md:col-span-2">
            <button className="btn-primary" type="submit">
              Create mock edition
            </button>
            <p className="mt-2 text-xs text-fg-muted">
              Create is submitted by the mock factory operator on the server. Your selected account does
              not sign this step.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
