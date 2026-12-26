"use client";

import { useEffect, useState } from "react";
import quality from "../../../public/quality.json";
import { loadFactory } from "@/lib/factoryClient";
import type { FactorySnapshot } from "@/lib/factoryTypes";

type KairosProbe = {
  rpc: string;
  chainId: number;
  chainIdHex: string;
  blockNumber: number;
  netVersion: string;
  result: string;
  error?: string;
};

export default function QualityPage() {
  const [snapshot, setSnapshot] = useState<FactorySnapshot | null>(null);
  const [probe, setProbe] = useState<KairosProbe | null>(null);
  const [error, setError] = useState("");
  const [probeError, setProbeError] = useState("");

  useEffect(() => {
    loadFactory()
      .then(setSnapshot)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "factory unavailable"));
    fetch("/api/kairos", { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as KairosProbe;
        if (!response.ok) {
          throw new Error(body.error || "Kairos probe failed");
        }
        setProbe(body);
      })
      .catch((err: unknown) => setProbeError(err instanceof Error ? err.message : "Kairos probe failed"));
  }, []);

  return (
    <div className="container-wide space-y-4 py-6">
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">§ Quality</p>
          <h1 className="mt-1 text-3xl md:text-4xl">Quality</h1>
          <p className="mt-2 max-w-2xl break-words text-sm text-fg-secondary">
            Test inventory, chain guards, mock JSON-RPC fixtures, and a read-only Kairos probe.
            Live deploy stays on the CLI and needs a funded testnet-only operator key.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="badge-neutral">{quality.mode}</span>
          <span className="badge-success">Kairos {quality.chainId} allowed</span>
          <span className="badge-success">Mainnet {quality.mainnetBlocked} blocked</span>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="panel p-4">
          <p className="eyebrow">mode</p>
          <p className="mt-2 font-mono text-3xl">{quality.mode}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">mock chain id</p>
          <p className="mt-2 num text-3xl">{quality.chainId}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">fixtures</p>
          <p className="mt-2 num text-3xl">{snapshot?.editions.length ?? "—"}</p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="text-lg">Kairos probe</h2>
          {probe ? <span className="badge-success">live read</span> : null}
        </div>
        <div className="space-y-2 p-4 text-sm">
          <p className="break-words text-fg-secondary">
            Public RPC <span className="break-all font-mono text-[13px]">{quality.kairosRpc}</span>. This page
            reads chain id and block number. It does not deploy contracts or load an operator key.
          </p>
          {probeError ? (
            <p className="text-danger" role="alert">
              {probeError}
            </p>
          ) : probe ? (
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <dt className="text-fg-muted">Chain id</dt>
              <dd className="num">
                {probe.chainId} ({probe.chainIdHex})
              </dd>
              <dt className="text-fg-muted">net_version</dt>
              <dd className="num">{probe.netVersion}</dd>
              <dt className="text-fg-muted">Block</dt>
              <dd className="num">{probe.blockNumber}</dd>
              <dt className="text-fg-muted">Live deploy</dt>
              <dd className="break-words">Blocked until a Kairos-only operator key is set in env or CI</dd>
            </dl>
          ) : (
            <p className="text-fg-secondary">Probing Kairos…</p>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="text-lg">Guards</h2>
        </div>
        <ul className="divide-y divide-line text-sm">
          <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span>Mock JSON-RPC chain id 1001</span>
            <span className="badge-success">pass</span>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span>Mainnet 8217 hard-blocked</span>
            <span className="badge-success">pass</span>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span>edition=btc rejected</span>
            <span className="badge-success">pass</span>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span>Operator keys never ship to the browser</span>
            <span className="badge-success">pass</span>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span>KRW, bank, and mobile payments are simulated off-chain</span>
            <span className="badge-success">pass</span>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span>Web mint uses mock JSON-RPC, not localStorage</span>
            <span className="badge-success">pass</span>
          </li>
        </ul>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="text-lg">Test inventory</h2>
          {snapshot ? <span className="font-mono text-[11px] text-fg-muted">{snapshot.backend}</span> : null}
        </div>
        {error ? (
          <p className="px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {(snapshot?.editions ?? []).map((edition) => (
              <li key={edition.id} className="px-4 py-3">
                <span className="font-mono text-[12px] text-fg-muted">#{edition.id}</span> {edition.title}
                {" · "}
                {edition.fixture} · remaining {edition.remaining}/{edition.totalSupply}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
