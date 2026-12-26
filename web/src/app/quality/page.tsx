export default function QualityPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Quality</h1>
      <ul className="list-disc pl-5 text-sm">
        <li>Mock JSON-RPC chain id 1001</li>
        <li>Mainnet 8217 hard-blocked</li>
        <li>edition=btc rejected</li>
        <li>Operator keys stay in CLI/CI secrets</li>
        <li>KRW, bank, and mobile payments are simulated off-chain</li>
      </ul>
    </div>
  );
}
