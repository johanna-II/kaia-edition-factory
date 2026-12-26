"use client";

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
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Airdrop claim #{editionId}</h1>
      {search.get("intalk_only") === "true" ? <p>intalk only</p> : null}
      <p>Connect a wallet and sign the claim. This mock page records the claim locally.</p>
      <button className="rounded bg-emerald-800 px-3 py-2 text-white" onClick={onClaim} type="button">
        Claim with wallet
      </button>
      {message ? <p>{message}</p> : null}
    </div>
  );
}

export default function ClaimPage() {
  return (
    <Suspense fallback={<p>loading</p>}>
      <ClaimInner />
    </Suspense>
  );
}
