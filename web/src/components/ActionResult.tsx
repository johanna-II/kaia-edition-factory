"use client";

import { shortAddress } from "@/lib/accounts";
import type { ActionResult as Result } from "@/lib/factoryTypes";

export default function ActionResult({ result, error }: { result: Result | null; error: string }) {
  return (
    <div aria-live="polite" aria-atomic="true" className="space-y-2">
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {result ? (
        <div className="rounded-md border border-line bg-sunken p-3 text-sm">
          <p>{result.message}</p>
          <p className="mt-1 text-fg-secondary">
            Signed by <span className="font-mono">{shortAddress(result.signedBy)}</span>
            {result.signerKind === "mock-operator" ? " (mock factory operator, not your wallet)" : null}
            {result.signerKind === "mock-buyer" || result.signerKind === "mock-bidder"
              ? " (mock account, not a connected wallet)"
              : null}
            {result.signerKind === "wallet"
              ? " (connected wallet address; mock JSON-RPC does not verify a signature)"
              : null}
          </p>
          {result.assertions.length ? (
            <ul className="mt-2 space-y-1">
              {result.assertions.map((item) => (
                <li key={item.label}>
                  <span className={item.pass ? "badge-success" : "badge-danger"}>{item.pass ? "pass" : "fail"}</span>{" "}
                  {item.label}: <span className="font-mono text-[12px]">{item.detail}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
