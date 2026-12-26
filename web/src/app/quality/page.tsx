import quality from "../../../public/quality.json";

export default function QualityPage() {
  return (
    <div className="container-wide space-y-4 py-6">
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">§ Quality</p>
          <h1 className="mt-1 text-3xl md:text-4xl">Quality</h1>
          <p className="mt-2 max-w-2xl text-sm text-fg-secondary">
            Mock chain and payment constraints for this factory. Live Kairos actions stay on the CLI.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="badge-neutral">{quality.mode}</span>
          <span className="badge-success">chain {quality.chainId}</span>
          <span className="badge-danger">blocked {quality.mainnetBlocked}</span>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="panel p-4">
          <p className="eyebrow">mode</p>
          <p className="mt-2 font-mono text-3xl">{quality.mode}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">chain id</p>
          <p className="mt-2 num text-3xl">{quality.chainId}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">mainnet blocked</p>
          <p className="mt-2 num text-3xl">{quality.mainnetBlocked}</p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="text-lg">Guards</h2>
        </div>
        <ul className="divide-y divide-line text-sm">
          <li className="px-4 py-3">Mock JSON-RPC chain id 1001</li>
          <li className="px-4 py-3">Mainnet 8217 hard-blocked</li>
          <li className="px-4 py-3">edition=btc rejected</li>
          <li className="px-4 py-3">Operator keys stay in CLI/CI secrets</li>
          <li className="px-4 py-3">KRW, bank, and mobile payments are simulated off-chain</li>
        </ul>
      </div>
    </div>
  );
}
