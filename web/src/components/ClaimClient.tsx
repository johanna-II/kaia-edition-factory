"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import ActionResultView from "@/components/ActionResult";
import SignerBar from "@/components/SignerBar";
import { hasHangul } from "@/lib/accounts";
import { claimUrl, readOrigin, subscribeOrigin } from "@/lib/claimUrl";
import { factoryAction, loadFactory } from "@/lib/factoryClient";
import type { ActionResult, FactorySnapshot } from "@/lib/factoryTypes";
import { DEFAULT_SIGNER, readSigner, subscribeSigner } from "@/lib/signer";

function ClaimInner({ initialOrigin }: { initialOrigin: string }) {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const editionId = Number(params.id);
  const signer = useSyncExternalStore(subscribeSigner, readSigner, () => DEFAULT_SIGNER);
  const [snapshot, setSnapshot] = useState<FactorySnapshot | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [error, setError] = useState("");
  const origin = useSyncExternalStore(subscribeOrigin, readOrigin, () => initialOrigin);
  const edition = snapshot?.editions.find((item) => item.id === editionId);
  const intalk = search.get("intalk_only") === "true" || Boolean(edition?.intalk);
  const urls = claimUrl(editionId, intalk, origin);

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

  async function onClaim() {
    setError("");
    try {
      const next = await factoryAction("claim", { editionId }, signer);
      setResult(next);
      setSnapshot(await loadFactory());
    } catch (err) {
      setError(err instanceof Error ? err.message : "claim failed");
    }
  }

  return (
    <div className="container-prose space-y-4 py-6">
      <Link href={edition ? `/edition/${editionId}` : "/"} className="link text-sm">
        back
      </Link>
      <section>
        <p className="eyebrow">§ Claim</p>
        <h1 className="mt-1 text-3xl md:text-4xl" lang={edition && hasHangul(edition.title) ? "ko" : undefined}>
          Airdrop claim #{editionId}
        </h1>
        {intalk ? (
          <p className="mt-2">
            <span className="badge-accent">intalk only</span>
          </p>
        ) : null}
        <p className="mt-2 text-sm text-fg-secondary">
          {signer.kind === "wallet"
            ? "This claim is submitted as the connected wallet address on the mock JSON-RPC. Mock mode does not verify a wallet signature."
            : `This mock page claims as ${signer.label} (${signer.address}). It is not a wallet signature.`}
        </p>
      </section>
      <SignerBar onError={setError} />
      <section className="panel">
        <div className="panel-header">
          <h2 className="text-lg">Claim URL</h2>
        </div>
        <div className="space-y-3 p-4 text-sm">
          <p>
            iOS claim URL: <span className="break-all font-mono text-[13px]">{urls.ios}</span>
          </p>
          <p>
            Android claim URL: <span className="break-all font-mono text-[13px]">{urls.aos}</span>
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/qr?data=${encodeURIComponent(urls.aos)}`}
            alt={`QR code for the claim URL ${urls.aos}`}
            width={192}
            height={192}
            className="rounded-md border border-line bg-raised"
          />
          {edition?.video ? (
            <video
              className="h-auto w-full max-w-full rounded-md border border-line sm:max-w-md"
              controls
              src="/fixtures/video/clip.mp4"
              aria-label="Airdrop fixture video"
            />
          ) : null}
        </div>
      </section>
      <section className="panel">
        <div className="panel-header">
          <h2 className="text-lg">Claim</h2>
        </div>
        <div className="space-y-3 p-4">
          <button className="btn-primary" onClick={onClaim} type="button">
            {signer.kind === "wallet" ? "Claim as connected wallet" : `Claim as ${signer.label}`}
          </button>
          <ActionResultView result={result} error={error} />
        </div>
      </section>
    </div>
  );
}

export default function ClaimClient({ initialOrigin }: { initialOrigin: string }) {
  return (
    <Suspense
      fallback={
        <div className="container-prose py-6">
          <p className="text-sm text-fg-muted">loading</p>
        </div>
      }
    >
      <ClaimInner initialOrigin={initialOrigin} />
    </Suspense>
  );
}
