"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import GeneratedTestData from "@/components/GeneratedTestData";
import SignerBar from "@/components/SignerBar";
import SuiteGrid from "@/components/SuiteGrid";
import { hasHangul } from "@/lib/accounts";
import { factoryAction, loadFactory } from "@/lib/factoryClient";
import type { FactorySnapshot } from "@/lib/factoryTypes";
import { SEEDED_FIXTURE_IDS } from "@/lib/suiteCases";
import type { EditionKind, PayMethod } from "@/lib/types";

const SEEDED = new Set<string>(SEEDED_FIXTURE_IDS);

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
  const fixtures = SEEDED_FIXTURE_IDS.map((fixture) => editions.find((edition) => edition.fixture === fixture)).filter(
    (edition): edition is NonNullable<typeof edition> => Boolean(edition),
  );
  const leftovers = editions.filter((edition) => !SEEDED.has(edition.fixture));

  return (
    <div className="container-wide space-y-3 py-5">
      <section className="space-y-4 pb-1">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">§ Kaia Edition Factory</p>
            <h1 className="mt-1 max-w-4xl text-3xl md:text-4xl">Test data generator for Kaia NFT editions</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-fg-secondary">
              Generate NFT test data in one step by combining payment methods, image resolutions, landscape and portrait
              images, and airdrop claim limits. Use the generated data immediately to design and run test cases,
              without manually uploading images and entering information in the back office. See the{" "}
              <Link href="/quality" className="link">
                Quality
              </Link>{" "}
              page for the test strategy and quality rules.
            </p>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-fg-secondary">
              Goal: reduce test preparation time by 98% or more, and keep test preparation independent of the shared
              back-office page.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <span className="badge-neutral">kairos 1001</span>
            <span className="badge-accent">mock</span>
            {snapshot ? <span className="badge-neutral">{snapshot.backend}</span> : null}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <article className="panel p-4">
            <h2 className="text-lg">1. Combine test conditions</h2>
            <p className="mt-2 text-sm leading-6 text-fg-secondary">
              Combine KAIA, bank, and mobile payments, one-time airdrops, auctions, and different image sizes and
              orientations.
            </p>
          </article>
          <article className="panel p-4">
            <h2 className="text-lg">2. Generate data automatically</h2>
            <p className="mt-2 text-sm leading-6 text-fg-secondary">
              One CLI command creates validated edition metadata and local images, without depending on back-office
              uploads.
            </p>
          </article>
          <article className="panel p-4">
            <h2 className="text-lg">3. Design and run tests</h2>
            <p className="mt-2 text-sm leading-6 text-fg-secondary">
              Use each data set and its expected result to write test cases, then run purchase, claim, and rejection
              scenarios on the mock chain.
            </p>
          </article>
        </div>
      </section>

      <GeneratedTestData />

      <SignerBar onError={setError} />

      <SuiteGrid snapshot={snapshot} onSnapshot={setSnapshot} />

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
        <section className="panel px-4 py-6 text-center">
          <p className="text-sm text-fg-secondary">Loading mock fixtures…</p>
        </section>
      ) : (
        <>
          <section className="panel" aria-labelledby="fixtures-heading">
            <div className="panel-header px-3 py-2">
              <h2 id="fixtures-heading" className="text-lg">
                Seeded fixtures
              </h2>
              <span className="font-mono text-[11px] text-fg-muted">{fixtures.length} of 5</span>
            </div>
            <div className="overflow-x-auto">
              <table className="data-table">
                <caption className="sr-only">Seeded mock fixtures with remaining supply</caption>
                <thead>
                  <tr>
                    <th scope="col">Id</th>
                    <th scope="col">Title</th>
                    <th scope="col">Remaining</th>
                    <th scope="col">Workbench</th>
                  </tr>
                </thead>
                <tbody>
                  {fixtures.map((edition) => (
                    <tr key={edition.id}>
                      <td className="font-mono text-[13px]">#{edition.id}</td>
                      <td lang={hasHangul(edition.title) ? "ko" : undefined}>{edition.title}</td>
                      <td className="num">
                        {edition.remaining}/{edition.totalSupply}
                      </td>
                      <td>
                        <Link className="link text-sm" href={`/edition/${edition.id}`}>
                          Open workbench
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {leftovers.length ? (
            <details className="panel">
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                Other editions ({leftovers.length})
              </summary>
              <div className="overflow-x-auto border-t border-line">
                <table className="data-table">
                  <caption className="sr-only">Leftover and custom editions</caption>
                  <thead>
                    <tr>
                      <th scope="col">Id</th>
                      <th scope="col">Title</th>
                      <th scope="col">Remaining</th>
                      <th scope="col">Workbench</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leftovers.map((edition) => (
                      <tr key={edition.id}>
                        <td className="font-mono text-[13px]">#{edition.id}</td>
                        <td lang={hasHangul(edition.title) ? "ko" : undefined}>{edition.title}</td>
                        <td className="num">
                          {edition.remaining}/{edition.totalSupply}
                        </td>
                        <td>
                          <Link className="link text-sm" href={`/edition/${edition.id}`}>
                            Open workbench
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : null}
        </>
      )}

      <details className="panel">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Create mock edition</summary>
        <form onSubmit={onCreate}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2">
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
      </details>

      <nav aria-label="Explore this project" className="grid gap-3 pt-1 md:grid-cols-2">
        <section className="panel p-4">
          <h2 className="text-lg">
            <Link href="/quality" className="link">Quality</Link>
          </h2>
          <p className="mt-2 text-sm text-fg-secondary">
            Read the QA hypothesis, test suites, pass criteria, quality references, and known gaps.
          </p>
        </section>
        <section className="panel p-4">
          <h2 className="text-lg">
            <Link href="/docs" className="link">Docs</Link>
          </h2>
          <p className="mt-2 text-sm text-fg-secondary">
            See the architecture, test oracles, Kairos boundary, and instructions for running the project locally.
          </p>
        </section>
      </nav>
    </div>
  );
}
