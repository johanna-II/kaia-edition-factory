"use client";

import Link from "next/link";
import { QualityGaps } from "@/components/QualityStrategy";
import { useEffect, useRef, useState } from "react";
import quality from "../../public/quality.json";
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

const DESIGN_GUARDS = [
  "Mock JSON-RPC chain id 1001 (local stand-in, not Kairos membership)",
  "Mainnet 8217 hard-blocked",
  "edition=btc rejected",
  "Operator keys never ship to the browser",
  "KRW, bank, and mobile payments are simulated off-chain",
  "Web mint uses mock JSON-RPC, not localStorage",
] as const;

export default function QualityInventory() {
  const [snapshot, setSnapshot] = useState<FactorySnapshot | null>(null);
  const [probe, setProbe] = useState<KairosProbe | null>(null);
  const [error, setError] = useState("");
  const [probeError, setProbeError] = useState("");
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function openLinkedInventory() {
      const id = window.location.hash.slice(1);
      if (id !== "combo" && id !== "inventory") return;
      const details = detailsRef.current;
      if (details) {
        details.open = true;
        document.getElementById(id)?.scrollIntoView({ block: "start" });
      }
    }
    openLinkedInventory();
    window.addEventListener("hashchange", openLinkedInventory);
    return () => window.removeEventListener("hashchange", openLinkedInventory);
  }, []);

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
    <div className="space-y-4">
      <div className="panel scroll-mt-24" id="kairos">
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

      <QualityGaps />

      <details ref={detailsRef} className="panel scroll-mt-24" id="supporting-inventory">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
          Test inventory, combination counts, and stack ({quality.totalTests} collected tests)
        </summary>
        <div className="space-y-4 border-t border-line p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="panel p-4">
            <p className="eyebrow">mode</p>
            <p className="mt-2 font-mono text-3xl">{quality.mode}</p>
          </div>
          <div className="panel p-4">
            <p className="eyebrow">collected tests</p>
            <p className="mt-2 num text-3xl">{quality.totalTests}</p>
          </div>
          <div className="panel p-4">
            <p className="eyebrow">web backend</p>
            <p className="mt-2 font-mono text-xl">{snapshot?.backend ?? "—"}</p>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="text-lg">Stack</h2>
          </div>
          <ul className="divide-y divide-line text-sm">
            <li className="px-4 py-3">Solidity 0.8.24 contracts: EditionNFT, EditionDrop, AuctionEscrow</li>
            <li className="px-4 py-3">Python 3.12 CLI and mock JSON-RPC on port 8546</li>
            <li className="px-4 py-3">Next.js 16 mock-first UI on local port 3460</li>
            <li className="px-4 py-3">Pytest layers and create covering arrays are listed below</li>
          </ul>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="text-lg">Design guards</h2>
            <span className="font-mono text-[11px] text-fg-muted">not live test output</span>
          </div>
          <ul className="divide-y divide-line text-sm">
            {DESIGN_GUARDS.map((guard) => (
              <li key={guard} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span>{guard}</span>
                <span className="badge-neutral">design guard</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="text-lg">Mock vs live</h2>
          </div>
          <p className="px-4 py-3 text-sm text-fg-secondary">
            Public UI mint uses mock JSON-RPC and does not deploy to Kairos. Mock chain id 1001 is a local
            stand-in. Mock success is not EVM execution of the contracts. Live deploy stays on the CLI.
          </p>
        </div>

        <div className="panel scroll-mt-24" id="combo">
          <div className="panel-header">
            <h2 className="text-lg">Create combinatorial sizes</h2>
          </div>
          <ul className="divide-y divide-line text-sm">
            <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span>CLI helper creates</span>
              <span className="num">{quality.combo.cliHelper}</span>
            </li>
            <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span>CLI process creates</span>
              <span className="num">{quality.combo.cliProcess}</span>
            </li>
            <li className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Web factory creates</span>
                <span className="num">{quality.combo.web}</span>
              </div>
              <p className="mt-1 text-fg-secondary">
                These {quality.combo.web} cases run only if the local factory on port 3460 is up. GitHub CI does
                not start Next.js, so they skip in CI. Skip is not PASS.
              </p>
            </li>
          </ul>
        </div>

        <div className="panel scroll-mt-24" id="inventory">
          <div className="panel-header">
            <h2 className="text-lg">Test inventory</h2>
            <span className="font-mono text-[11px] text-fg-muted">{quality.collectCommand}</span>
          </div>
          {error ? (
            <p className="px-4 py-3 text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <div className="overflow-x-auto">
            <table className="data-table">
              <caption className="sr-only">Pytest layers and collected counts</caption>
              <thead>
                <tr>
                  <th scope="col">Layer</th>
                  <th scope="col">Path</th>
                  <th scope="col">Count</th>
                  <th scope="col">Runner</th>
                </tr>
              </thead>
              <tbody>
                {quality.layers.map((layer) => (
                  <tr key={layer.key}>
                    <td>
                      <span className="font-medium">{layer.label}</span>
                      <div className="text-xs text-fg-secondary">{layer.description}</div>
                    </td>
                    <td className="font-mono text-[12px]">{layer.path}</td>
                    <td className="num">{layer.count}</td>
                    <td className="text-sm text-fg-secondary">{layer.runner}</td>
                  </tr>
                ))}
                <tr>
                  <td className="font-medium">Total</td>
                  <td className="font-mono text-[12px]">tests/</td>
                  <td className="num">{quality.totalTests}</td>
                  <td className="text-sm text-fg-secondary">pytest --collect-only</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </details>
    </div>
  );
}
