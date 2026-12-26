"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import ActionResultView from "@/components/ActionResult";
import { factoryAction, loadFactory } from "@/lib/factoryClient";
import type { ActionResult, FactorySnapshot } from "@/lib/factoryTypes";
import { DEFAULT_SIGNER, readSigner, subscribeSigner } from "@/lib/signer";
import { CATEGORY_LABELS, HOME_SUITE_CASES, RUNNABLE_SUITE_IDS, type SuiteCase } from "@/lib/suiteCases";

function inspectHref(item: SuiteCase, snapshot: FactorySnapshot | null): string | null {
  if (item.id === "qr-claim-page") {
    const edition = snapshot?.editions.find((entry) => entry.fixture === "video-qr-claim");
    return edition ? `/claim/${edition.id}?intalk_only=true` : null;
  }
  return item.href || "/quality";
}

function cardClass(active: boolean, inspect: boolean): string {
  const inspectTone = inspect ? "border-dashed" : "";
  return `flex w-full min-w-0 flex-col items-start gap-1 rounded-md border px-2.5 py-2 text-left transition-colors ${inspectTone} ${
    active
      ? "border-fg bg-ink text-ink-contrast"
      : "border-line-strong bg-surface hover:border-fg"
  }`;
}

export default function SuiteGrid({
  snapshot,
  onSnapshot,
}: {
  snapshot: FactorySnapshot | null;
  onSnapshot?: (next: FactorySnapshot) => void;
}) {
  const signer = useSyncExternalStore(subscribeSigner, readSigner, () => DEFAULT_SIGNER);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [error, setError] = useState("");
  const runnableCount = RUNNABLE_SUITE_IDS.length;

  const summary = useMemo(
    () => `${runnableCount} live mock runs · QR inspect · inventory on Quality`,
    [runnableCount],
  );

  const stamp = error ? "fail" : result ? (result.ok ? "pass" : "fail") : null;

  async function refresh() {
    const next = await loadFactory();
    onSnapshot?.(next);
  }

  async function runCase(item: SuiteCase) {
    if (busy || item.kind !== "run") return;
    setActiveId(item.id);
    setError("");
    setResult(null);
    setBusy(true);
    try {
      const next = await factoryAction("suite", { caseId: item.id }, signer);
      setResult(next);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "suite case failed");
    } finally {
      setBusy(false);
    }
  }

  async function runAll() {
    if (busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    const failures: string[] = [];
    try {
      for (const id of RUNNABLE_SUITE_IDS) {
        setActiveId(id);
        try {
          const next = await factoryAction("suite", { caseId: id }, signer);
          setResult(next);
          if (!next.ok) failures.push(id);
        } catch (err) {
          failures.push(id);
          setError(err instanceof Error ? err.message : "suite case failed");
        }
      }
      await refresh();
      if (failures.length) {
        setError(`Suite finished with failures: ${failures.join(", ")}`);
      } else {
        setResult((current) =>
          current
            ? { ...current, message: `Ran ${RUNNABLE_SUITE_IDS.length} live mock cases. Last: ${current.message}` }
            : current,
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="suite" className="panel scroll-mt-20 px-3 py-3" aria-busy={busy} aria-labelledby="suite-heading">
      <div className="mb-2 flex flex-col gap-2 px-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3">
        <div className="min-w-0">
          <h2 id="suite-heading" className="text-lg">
            Visitor test suite
          </h2>
          <p className="mt-0.5 text-[11px] text-fg-muted">{summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-secondary btn-sm" type="button" onClick={() => void runAll()}>
            Run all {runnableCount} live mock cases
          </button>
          <Link href="/quality" className="text-xs text-fg-muted underline decoration-line underline-offset-2 hover:text-fg">
            Quality inventory
          </Link>
        </div>
      </div>
      <p className="mb-2 px-1 text-xs text-fg-secondary">
        Live cards run mock JSON-RPC actions or confirm a rejection. The dashed QR card only inspects the claim page.
        Combo counts, pytest totals, and the mainnet guard live on Quality. This UI never asks for a private key.
      </p>
      <div className="mb-3 px-1">
        <p className="sr-only" aria-live="polite">
          {busy ? `Running ${activeId ?? "suite"}` : stamp ? `Last result ${stamp}` : ""}
        </p>
        {busy ? (
          <p className="mb-2 text-xs text-fg-secondary" aria-live="polite">
            Running {activeId ?? "suite"}…
          </p>
        ) : null}
        <ActionResultView result={result} error={error} />
      </div>
      <fieldset
        className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0 md:[grid-template-columns:repeat(auto-fill,minmax(11.5rem,1fr))]"
        aria-busy={busy}
      >
        <legend className="sr-only">Visitor test suite</legend>
        {HOME_SUITE_CASES.map((item) => {
          const active = item.id === activeId;
          const inspect = item.kind === "inspect";
          const className = cardClass(active, inspect);
          const body = (
            <>
              <span className="font-mono text-[12px]">{item.id}</span>
              <span className={`text-[12px] leading-snug ${active ? "opacity-90" : "text-fg"}`}>{item.title}</span>
              <span className="mt-0.5 flex flex-wrap items-center gap-1">
                <span
                  className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide ${
                    active ? "border-ink-contrast/40 text-ink-contrast" : "border-line-strong bg-sunken text-fg-secondary"
                  }`}
                >
                  {inspect ? "inspect" : CATEGORY_LABELS[item.category]}
                </span>
                {active && stamp ? (
                  <span
                    className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide ${
                      stamp === "pass"
                        ? active
                          ? "border-ink-contrast/40 text-ink-contrast"
                          : "border-success/40 bg-success-soft text-success"
                        : active
                          ? "border-ink-contrast/40 text-ink-contrast"
                          : "border-danger/40 bg-danger-soft text-danger"
                    }`}
                  >
                    {stamp}
                  </span>
                ) : null}
              </span>
            </>
          );
          if (item.kind === "run") {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void runCase(item)}
                aria-pressed={active}
                aria-disabled={busy}
                title={item.detail}
                className={className}
              >
                {body}
              </button>
            );
          }
          const href = inspectHref(item, snapshot);
          if (!href) {
            return (
              <span
                key={item.id}
                title={snapshot ? "Video fixture is not in the catalog yet." : "Loading QR claim target…"}
                aria-disabled="true"
                className={`${className} cursor-wait opacity-70`}
              >
                {body}
              </span>
            );
          }
          return (
            <Link
              key={item.id}
              href={href}
              title={item.detail}
              onClick={() => setActiveId(item.id)}
              className={className}
            >
              {body}
            </Link>
          );
        })}
      </fieldset>
    </section>
  );
}
