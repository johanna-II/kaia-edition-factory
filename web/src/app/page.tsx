"use client";

import Link from "next/link";
import { FormEvent, useState, useSyncExternalStore } from "react";
import { createEdition, getServerState, loadState, subscribeMock } from "@/lib/mockStore";
import type { Edition, EditionKind, PayMethod } from "@/lib/types";
import { connectWallet } from "@/lib/wallet";

export default function HomePage() {
  const editions = useSyncExternalStore(
    subscribeMock,
    () => loadState().editions,
    () => getServerState().editions,
  );
  const [wallet, setWallet] = useState("mock-wallet");
  const [error, setError] = useState("");

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const kind = String(data.get("kind") || "eth") as EditionKind;
    if (kind !== "eth" && kind !== "auction") {
      setError("edition must be eth or auction");
      return;
    }
    try {
      createEdition({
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
      event.currentTarget.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "create failed");
    }
  }

  async function onConnect() {
    setError("");
    try {
      setWallet(await connectWallet());
    } catch (err) {
      setError(err instanceof Error ? err.message : "wallet failed");
    }
  }

  return (
    <div className="container-wide space-y-4 py-6">
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">§ Editions</p>
          <h1 className="mt-1 text-3xl md:text-4xl">Mock editions</h1>
          <p className="mt-2 max-w-2xl text-sm text-fg-secondary">
            Purchases, airdrop claims, and auction bids are signed in this UI. Operator keys never
            ship to the browser. Live Kairos actions stay on the CLI.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="badge-neutral">kairos 1001</span>
          <span className="badge-neutral">{editions.length} editions</span>
          <span className="badge-accent">mock</span>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2 className="text-lg">Wallet</h2>
          <span className="font-mono text-[11px] text-fg-muted">Kairos only</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <button className="btn-secondary" onClick={onConnect} type="button">
            Connect wallet
          </button>
          <span className="font-mono text-[13px] text-fg-secondary">wallet: {wallet}</span>
        </div>
      </section>

      <form className="panel" onSubmit={onCreate}>
        <div className="panel-header">
          <h2 className="text-lg">Create mock edition</h2>
          <span className="font-mono text-[11px] text-fg-muted">localStorage</span>
        </div>
        <div className="grid gap-3 p-4 md:grid-cols-2">
          <div>
            <label htmlFor="kind" className="field-label">
              edition
            </label>
            <select id="kind" name="kind" className="field">
              <option value="eth">eth</option>
              <option value="auction">auction</option>
            </select>
          </div>
          <div>
            <label htmlFor="title" className="field-label">
              title
            </label>
            <input id="title" name="title" className="field" defaultValue="생성테스트" />
          </div>
          <div>
            <label htmlFor="totalSupply" className="field-label">
              totalSupply
            </label>
            <input id="totalSupply" name="totalSupply" type="number" className="field field-mono" defaultValue={5} />
          </div>
          <div>
            <label htmlFor="quantityPerUser" className="field-label">
              quantityPerUser
            </label>
            <input id="quantityPerUser" name="quantityPerUser" type="number" className="field field-mono" defaultValue={1} />
          </div>
          <div>
            <label htmlFor="coin" className="field-label">
              coin (KAIA)
            </label>
            <input id="coin" name="coin" type="number" className="field field-mono" defaultValue={0} />
          </div>
          <div>
            <label htmlFor="krw" className="field-label">
              krw
            </label>
            <input id="krw" name="krw" type="number" className="field field-mono" defaultValue={0} />
          </div>
          <div>
            <label htmlFor="pay" className="field-label">
              pay
            </label>
            <select id="pay" name="pay" className="field">
              <option value="">auto</option>
              <option value="coinmobile">coinmobile</option>
              <option value="coinbank">coinbank</option>
              <option value="mobile">mobile</option>
              <option value="bank">bank</option>
            </select>
          </div>
          <div>
            <label htmlFor="auctionStartPrice" className="field-label">
              auctionStartPrice
            </label>
            <input id="auctionStartPrice" name="auctionStartPrice" type="number" className="field field-mono" defaultValue={1} />
          </div>
          <div>
            <label htmlFor="auctionMaxPrice" className="field-label">
              auctionMaxPrice
            </label>
            <input id="auctionMaxPrice" name="auctionMaxPrice" type="number" className="field field-mono" defaultValue={100000} />
          </div>
          <div className="flex flex-wrap items-center gap-4 md:col-span-2">
            <label className="flex items-center gap-2 text-sm text-fg-secondary">
              <input name="video" type="checkbox" className="h-4 w-4 accent-[var(--accent)]" /> video
            </label>
            <label className="flex items-center gap-2 text-sm text-fg-secondary">
              <input name="offline" type="checkbox" className="h-4 w-4 accent-[var(--accent)]" /> offline
            </label>
            <label className="flex items-center gap-2 text-sm text-fg-secondary">
              <input name="intalk" type="checkbox" className="h-4 w-4 accent-[var(--accent)]" /> intalk
            </label>
          </div>
          <div className="md:col-span-2">
            <button className="btn-primary" type="submit">
              Create mock edition
            </button>
          </div>
        </div>
      </form>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {editions.length === 0 ? (
        <section className="panel px-6 py-14 text-center">
          <p className="font-serif text-xl text-fg">No editions yet.</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-fg-secondary">
            Create a mock edition above. It is stored in this browser.
          </p>
        </section>
      ) : (
        <ul className="space-y-3">
          {editions.map((edition: Edition) => (
            <li key={edition.id} className="panel">
              <div className="panel-header">
                <h2 className="text-lg">
                  <span className="font-mono text-[13px] text-fg-muted">#{edition.id}</span> {edition.title}
                </h2>
                <Link className="link text-sm" href={`/edition/${edition.id}`}>
                  open
                </Link>
              </div>
              <p className="px-4 py-3 text-sm text-fg-secondary">
                <span className="badge-neutral mr-2">{edition.kind}</span>
                supply <span className="num">{edition.minted}/{edition.totalSupply}</span>
                {" · "}KAIA <span className="num">{edition.coin}</span>
                {" · "}KRW <span className="num">{edition.krw}</span>
                {" · "}
                {edition.airdrop ? "airdrop" : "sale"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
