"use client";

import { useState, useSyncExternalStore } from "react";
import { connectWallet } from "@/lib/wallet";
import { shortAddress } from "@/lib/accounts";
import {
  DEFAULT_SIGNER,
  mockBidder,
  mockBuyer,
  readSigner,
  subscribeSigner,
  writeSigner,
} from "@/lib/signer";

export default function SignerBar({ onError }: { onError?: (message: string) => void }) {
  const signer = useSyncExternalStore(subscribeSigner, readSigner, () => DEFAULT_SIGNER);
  const [busy, setBusy] = useState(false);

  async function onConnect() {
    setBusy(true);
    onError?.("");
    try {
      const address = await connectWallet();
      writeSigner({ kind: "wallet", address, label: "Connected wallet" });
    } catch (error) {
      onError?.(error instanceof Error ? error.message : "wallet failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel px-3 py-2" aria-label="Signer">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Signer account">
          <span className="eyebrow mr-1">Signer</span>
          <button
            className={signer.kind === "mock-buyer" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
            type="button"
            role="radio"
            aria-checked={signer.kind === "mock-buyer"}
            onClick={() => writeSigner(mockBuyer())}
          >
            Buyer
          </button>
          <button
            className={signer.kind === "mock-bidder" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
            type="button"
            role="radio"
            aria-checked={signer.kind === "mock-bidder"}
            onClick={() => writeSigner(mockBidder())}
          >
            Bidder
          </button>
          <button
            className={signer.kind === "wallet" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
            type="button"
            role="radio"
            aria-checked={signer.kind === "wallet"}
            onClick={() => void onConnect()}
            disabled={busy}
          >
            {busy ? "Connecting…" : "Wallet"}
          </button>
        </div>
        <p className="text-sm">
          Signed as <span className="font-medium">{signer.label}</span>{" "}
          <span className="font-mono text-[13px]">{shortAddress(signer.address)}</span>
          {signer.kind !== "wallet" ? (
            <span className="ml-2 badge-neutral">mock account</span>
          ) : (
            <span className="ml-2 badge-accent">wallet</span>
          )}
        </p>
      </div>
      <details className="mt-2 border-t border-line pt-2">
        <summary className="cursor-pointer text-xs text-fg-secondary">Signer notes</summary>
        <p className="mt-2 break-words text-xs text-fg-secondary">
          Purchases, claims, and bids use the selected account. Mock accounts are unlocked test
          addresses and are not wallet signatures. A connected wallet supplies an address only;
          this mock UI does not verify a Kairos signature. Live wallet-signed actions stay on a
          funded testnet account through the CLI. Kairos only.
        </p>
      </details>
    </section>
  );
}
