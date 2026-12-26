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
    <div className="space-y-6">
      <section className="rounded border border-stone-300 bg-white p-4">
        <h1 className="text-2xl font-semibold">Mock editions</h1>
        <p className="mt-2 text-sm text-stone-600">
          Purchases, airdrop claims, and auction bids are signed in this UI. Operator keys never
          ship to the browser. Live Kairos actions stay on the CLI.
        </p>
        <div className="mt-3 flex gap-3">
          <button className="rounded bg-stone-900 px-3 py-1 text-white" onClick={onConnect} type="button">
            Connect wallet
          </button>
          <span className="text-sm">wallet: {wallet}</span>
        </div>
      </section>

      <form className="grid gap-3 rounded border border-stone-300 bg-white p-4 md:grid-cols-2" onSubmit={onCreate}>
        <label className="text-sm">
          edition
          <select name="kind" className="mt-1 w-full border px-2 py-1">
            <option value="eth">eth</option>
            <option value="auction">auction</option>
          </select>
        </label>
        <label className="text-sm">
          title
          <input name="title" className="mt-1 w-full border px-2 py-1" defaultValue="생성테스트" />
        </label>
        <label className="text-sm">
          totalSupply
          <input name="totalSupply" type="number" className="mt-1 w-full border px-2 py-1" defaultValue={5} />
        </label>
        <label className="text-sm">
          quantityPerUser
          <input name="quantityPerUser" type="number" className="mt-1 w-full border px-2 py-1" defaultValue={1} />
        </label>
        <label className="text-sm">
          coin (KAIA)
          <input name="coin" type="number" className="mt-1 w-full border px-2 py-1" defaultValue={0} />
        </label>
        <label className="text-sm">
          krw
          <input name="krw" type="number" className="mt-1 w-full border px-2 py-1" defaultValue={0} />
        </label>
        <label className="text-sm">
          pay
          <select name="pay" className="mt-1 w-full border px-2 py-1">
            <option value="">auto</option>
            <option value="coinmobile">coinmobile</option>
            <option value="coinbank">coinbank</option>
            <option value="mobile">mobile</option>
            <option value="bank">bank</option>
          </select>
        </label>
        <label className="text-sm">
          auctionStartPrice
          <input name="auctionStartPrice" type="number" className="mt-1 w-full border px-2 py-1" defaultValue={1} />
        </label>
        <label className="text-sm">
          auctionMaxPrice
          <input name="auctionMaxPrice" type="number" className="mt-1 w-full border px-2 py-1" defaultValue={100000} />
        </label>
        <label className="text-sm">
          <input name="video" type="checkbox" /> video
        </label>
        <label className="text-sm">
          <input name="offline" type="checkbox" /> offline
        </label>
        <label className="text-sm">
          <input name="intalk" type="checkbox" /> intalk
        </label>
        <button className="rounded bg-emerald-800 px-3 py-2 text-white" type="submit">
          Create mock edition
        </button>
      </form>
      {error ? <p className="text-red-700">{error}</p> : null}

      <ul className="space-y-3">
        {editions.map((edition) => (
          <li key={edition.id} className="rounded border border-stone-300 bg-white p-4">
            <div className="flex items-center justify-between">
              <strong>
                #{edition.id} {edition.title}
              </strong>
              <Link className="text-sm underline" href={`/edition/${edition.id}`}>
                open
              </Link>
            </div>
            <p className="text-sm text-stone-600">
              {edition.kind} · supply {edition.minted}/{edition.totalSupply} · KAIA {edition.coin} · KRW{" "}
              {edition.krw} · {edition.airdrop ? "airdrop" : "sale"}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
