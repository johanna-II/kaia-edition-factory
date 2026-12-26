"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { loadState, mint } from "@/lib/mockStore";

function ClaimInner() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const editionId = Number(params.id);
  const [message, setMessage] = useState("");
  const edition = loadState().editions.find((item) => item.id === editionId);

  function onClaim() {
    try {
      if (!edition?.airdrop) {
        throw new Error("not an airdrop");
      }
      const token = mint(editionId, "mock-wallet");
      setMessage(`claimed token ${token}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "claim failed");
    }
  }

  return (
    <div className="container-prose space-y-4 py-6">
      <Link href={edition ? `/edition/${editionId}` : "/"} className="link text-sm">
        back
      </Link>
      <section>
        <p className="eyebrow">§ Claim</p>
        <h1 className="mt-1 text-3xl md:text-4xl">Airdrop claim #{editionId}</h1>
        {search.get("intalk_only") === "true" ? (
          <p className="mt-2">
            <span className="badge-accent">intalk only</span>
          </p>
        ) : null}
        <p className="mt-2 text-sm text-fg-secondary">
          Connect a wallet and sign the claim. This mock page records the claim locally.
        </p>
      </section>
      <section className="panel">
        <div className="panel-header">
          <h2 className="text-lg">Wallet claim</h2>
        </div>
        <div className="space-y-3 p-4">
          <button className="btn-primary" onClick={onClaim} type="button">
            Claim with wallet
          </button>
          {message ? <p className="text-sm text-fg-secondary">{message}</p> : null}
        </div>
      </section>
    </div>
  );
}

export default function ClaimPage() {
  return (
    <Suspense
      fallback={
        <div className="container-prose py-6">
          <p className="text-sm text-fg-muted">loading</p>
        </div>
      }
    >
      <ClaimInner />
    </Suspense>
  );
}
