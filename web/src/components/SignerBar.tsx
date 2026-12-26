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
    <section className="panel">
      <div className="panel-header">
        <h2 className="text-lg">Signer</h2>
        <span className="font-mono text-[11px] text-fg-muted">Kairos only</span>
      </div>
      <div className="space-y-3 p-4">
        <p className="break-words text-sm text-fg-secondary">
          Purchases, claims, and bids use the selected account. Mock accounts are unlocked test
          addresses and are not wallet signatures. A connected wallet supplies an address only;
          this mock UI does not verify a Kairos signature. Live wallet-signed actions stay on a
          funded testnet account through the CLI.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button className="btn-secondary w-full sm:w-auto" type="button" onClick={() => writeSigner(mockBuyer())}>
            Use mock buyer
          </button>
          <button className="btn-secondary w-full sm:w-auto" type="button" onClick={() => writeSigner(mockBidder())}>
            Use mock bidder
          </button>
          <button className="btn-primary w-full sm:w-auto" type="button" onClick={onConnect} disabled={busy}>
            Connect wallet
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
    </section>
  );
}
