import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import quality from "../../../public/quality.json";

export const metadata: Metadata = {
  title: "Docs · Kaia Edition Factory",
  description: "Test strategy, architecture, mock chain, and Kairos boundary for the Kaia edition factory.",
};

const TOC = [
  ["strategy", "Test strategy"],
  ["combo", "Create combinatorial coverage"],
  ["architecture", "Architecture"],
  ["contracts", "Contracts and mock chain"],
  ["kairos", "Kairos boundary"],
  ["local", "Run locally"],
] as const;

function Section({
  id,
  index,
  title,
  children,
}: Readonly<{ id: string; index: number; title: string; children: ReactNode }>) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 border-t border-line pt-8">
      <p className="eyebrow">§{String(index).padStart(2, "0")}</p>
      <h2 id={`${id}-heading`} className="mt-1 mb-4 text-2xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function DocsPage() {
  return (
    <div className="container-wide grid grid-cols-1 gap-10 py-10 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="On this page" className="hidden lg:block">
        <div className="sticky top-24">
          <p className="eyebrow mb-3">On this page</p>
          <ol className="space-y-2 text-sm">
            {TOC.map(([id, label], i) => (
              <li key={id}>
                <a href={`#${id}`} className="text-fg-secondary hover:text-fg">
                  <span className="num mr-2 text-fg-muted">{String(i + 1).padStart(2, "0")}</span>
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>

      <div className="min-w-0 max-w-4xl space-y-10">
        <header>
          <p className="eyebrow">§ Docs</p>
          <h1 className="mt-1 text-4xl md:text-5xl">Documentation</h1>
          <p className="mt-3 max-w-2xl text-fg-secondary">
            Test data generator for Kaia KIP-17 NFT editions. Run{" "}
            <code className="font-mono text-sm">python -m edition generate --out test-data</code> to generate combined
            edition metadata and images offline. This page records the stack, architecture, test
            oracles, and which suites actually run. The QA strategy, pass criteria, quality references, and collected
            test inventory are on{" "}
            <Link href="/quality" className="link">
              Quality
            </Link>
            .
          </p>
        </header>

        <Section id="strategy" index={1} title="Test strategy">
          <p className="mb-4 text-sm text-fg-secondary">
            Five pytest layers. Collected inventory is {quality.totalTests} tests. Artifact contract tests inspect
            ABI files. They do not execute Solidity on an EVM.
          </p>
          <div className="panel overflow-x-auto">
            <table className="data-table">
              <caption className="sr-only">Test layers and collected counts</caption>
              <thead>
                <tr>
                  <th scope="col">Layer</th>
                  <th scope="col">Count</th>
                  <th scope="col">What it pins down</th>
                </tr>
              </thead>
              <tbody>
                {quality.layers.map((layer) => (
                  <tr key={layer.key}>
                    <td>
                      <span className="font-medium">{layer.label}</span>
                      <div className="font-mono text-[11px] text-fg-muted">{layer.path}</div>
                    </td>
                    <td className="num">{layer.count}</td>
                    <td className="text-sm text-fg-secondary">{layer.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="mt-6 mb-2 text-lg">Oracles and non-oracles</h3>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-fg-secondary">
            <li>
              Oracles: create rules, mock remaining supply and prices, CLI JSON, factory JSON, compiled ABI
              selectors, and the mainnet chain guard.
            </li>
            <li>
              Non-oracles: mock chain id 1001, mock transaction success, artifact presence, public UI mint, the
              read-only Kairos probe, skipped web combo cases, and skipped live smoke.
            </li>
          </ul>
        </Section>

        <Section id="combo" index={2} title="Create combinatorial coverage">
          <p className="mb-4 text-sm text-fg-secondary">
            Pairwise alone is not the target. The generator builds a deterministic 3-way covering array, a full
            cartesian of kind, price mode, and media flags, plus explicit boundaries. Design notes live in{" "}
            <span className="font-mono text-[13px]">docs/CREATE_TEST_DESIGN.md</span>.
          </p>
          <div className="panel overflow-x-auto">
            <table className="data-table">
              <caption className="sr-only">Generated create combinatorial sizes</caption>
              <thead>
                <tr>
                  <th scope="col">Surface</th>
                  <th scope="col">Cases</th>
                  <th scope="col">When it runs</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>CLI helper create</td>
                  <td className="num">{quality.combo.cliHelper}</td>
                  <td className="text-sm text-fg-secondary">In-process mock. Always in the integration suite.</td>
                </tr>
                <tr>
                  <td>CLI process create</td>
                  <td className="num">{quality.combo.cliProcess}</td>
                  <td className="text-sm text-fg-secondary">
                    <span className="font-mono text-[13px]">python -m edition create</span> on the mock chain.
                  </td>
                </tr>
                <tr>
                  <td>Web factory create</td>
                  <td className="num">{quality.combo.web}</td>
                  <td className="text-sm text-fg-secondary">
                    Only if the local factory at port 3460 is up. GitHub CI does not start Next.js, so these
                    cases skip in CI. Skip is not PASS.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="architecture" index={3} title="Architecture">
          <pre className="code-block text-[12px] leading-relaxed" aria-label="Architecture diagram">{`Browser UI ── /api/factory (mutations)
           ├─ /api/mock-rpc (read-only)
           └─ /api/kairos (read-only public probe)

Factory server ── python mock :8546 if healthy
               └─ in-process TypeScript mock otherwise

CLI --mode mock ── in-process Python mock, or :8546
CLI --mode live ── Kairos 1001 only
Mainnet 8217     ── blocked`}</pre>
          <div className="panel mt-4 overflow-x-auto">
            <table className="data-table">
              <caption className="sr-only">Technology stack</caption>
              <thead>
                <tr>
                  <th scope="col">Layer</th>
                  <th scope="col">Technology</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Contracts</td>
                  <td className="text-sm text-fg-secondary">Solidity 0.8.24 EditionNFT, EditionDrop, AuctionEscrow</td>
                </tr>
                <tr>
                  <td>CLI / Python mock</td>
                  <td className="text-sm text-fg-secondary">Python 3.12, src/edition, src/mock_chain on port 8546</td>
                </tr>
                <tr>
                  <td>Web</td>
                  <td className="text-sm text-fg-secondary">Next.js 16, React 19, TypeScript ~6.0.3, local port 3460</td>
                </tr>
                <tr>
                  <td>Web mock</td>
                  <td className="text-sm text-fg-secondary">In-process TypeScript JSON-RPC matching the Python mock</td>
                </tr>
                <tr>
                  <td>Tests</td>
                  <td className="text-sm text-fg-secondary">pytest across five layers; create covering arrays</td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul className="mt-4 space-y-1.5 text-sm text-fg-secondary">
            <li>The mode switch is mock or live. Two mock JSON-RPC implementations exist: Python and TypeScript.</li>
            <li>The public UI mints through mock JSON-RPC. It does not deploy to Kairos.</li>
            <li>Operator keys never go to the browser. Create is submitted by the mock factory operator on the server.</li>
            <li>
              Known seams: sale window from future= is not applied on create; dual mocks can drift; web catalog
              JSON can drift from mock-chain state.
            </li>
          </ul>
        </Section>

        <Section id="contracts" index={4} title="Contracts and mock chain">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-fg-secondary">
            <li>
              <span className="font-mono text-[13px]">EditionNFT</span> — KIP-17 mint, tokenURI, ownerOf.
            </li>
            <li>
              <span className="font-mono text-[13px]">EditionDrop</span> — createEdition, buy, claimAirdrop, mintPaid
              after simulated KRW, operatorMint.
            </li>
            <li>
              <span className="font-mono text-[13px]">AuctionEscrow</span> — escrow, KAIA bids, refund, settle.
            </li>
          </ul>
          <p className="mt-4 text-sm text-fg-secondary">
            Mock backends decode 4-byte selectors and update an in-memory state machine. They report chain id 1001
            as a local stand-in. Mock success is not EVM execution of the contracts. Live deploy uses compiled
            artifacts and signed Kairos transactions on the CLI.
          </p>
        </Section>

        <Section id="kairos" index={5} title="Kairos boundary">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-fg-secondary">
            <li>Live RPC is the public Kairos endpoint. Chain id 1001. Mainnet 8217 stays blocked.</li>
            <li>
              <span className="font-mono text-[13px]">/api/kairos</span> and{" "}
              <span className="font-mono text-[13px]">python -m edition probe</span> are read-only. They do not
              deploy and they do not load an operator key.
            </li>
            <li>
              Live deploy and smoke need a funded testnet-only operator key that only the operator can create.
              A missing key prints SKIP. SKIP is not PASS. This UI never asks for a private key.
            </li>
            <li>Mock mint on the public site is not a Kairos deploy.</li>
          </ul>
        </Section>

        <Section id="local" index={6} title="Run locally">
          <pre className="code-block text-[12px]">{`# Mock demo and pytest
python -m pip install -r requirements.txt
$env:PYTHONPATH = "src"
python -m edition demo --mode mock
python -m pytest tests/unit tests/integration tests/contracts tests/security tests/performance --mode mock

# Optional Python mock JSON-RPC
python -m mock_chain.run_server

# Web preview on port 3460
cd web
npm install
npx next dev -p 3460`}</pre>
          <p className="mt-4 text-sm text-fg-secondary">
            Source:{" "}
            <a
              href="https://github.com/johanna-II/kaia-edition-factory"
              target="_blank"
              rel="noopener noreferrer"
              className="link"
            >
              github.com/johanna-II/kaia-edition-factory
            </a>
            {" · "}
            <Link href="/quality" className="link">
              Quality
            </Link>
          </p>
        </Section>
      </div>
    </div>
  );
}
