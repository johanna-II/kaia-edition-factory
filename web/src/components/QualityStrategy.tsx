import type { ReactNode } from "react";
import Link from "next/link";
import quality from "../../public/quality.json";
import { RUNNABLE_SUITE_IDS } from "@/lib/suiteCases";

const SUITES: [string, string, string][] = [
  [
    "Test data generation",
    "tests/unit/test_generate.py · src/edition/generate.py",
    "Generates all 42 combinations of 7 distribution types, 3 orientations, and 2 resolutions. Checks image dimensions, metadata, payment flags, and the one-time airdrop limit.",
  ],
  [
    "Visitor BVT",
    "Home page · web/src/lib/suiteCases.ts",
    `${RUNNABLE_SUITE_IDS.length} runnable mock cases covering creation, purchases, airdrop claims, KRW orders, auctions, bulk replay, and expected rejections.`,
  ],
  [
    "Create combinations",
    "tests/create_combo.py",
    `${quality.combo.cliHelper} CLI helper, ${quality.combo.cliProcess} CLI process, and ${quality.combo.web} web factory creates. Checks metadata, prices, payment flags, and supply. Web cases run only with the local factory.`,
  ],
  [
    "Distribution lifecycle",
    "tests/integration/test_mock_flows.py · tests/unit/test_payments_bulk.py",
    "Supply caps, per-account limits, wrong payments, airdrop claims, paid KRW minting, auction settlement and refunds, and idempotent bulk requests.",
  ],
  [
    "Metadata and QR",
    "tests/unit/test_metadata_qr.py",
    "Image and video metadata, offline and Intalk flags, optional fields, and QR claim URLs.",
  ],
  [
    "Contract interface",
    "tests/contracts/test_artifacts.py",
    "Compiled KIP-17, drop, and auction ABI surfaces, function selectors, events, and bytecode presence.",
  ],
  [
    "Security and performance",
    "tests/security · tests/unit/test_chain_guard.py · tests/performance",
    "Mainnet and unknown-chain blocking, operator key handling, skipped live smoke, and a mock bulk claim of five tokens under two seconds.",
  ],
];

const CRITERIA: [string, string][] = [
  ["Entry", "Test data is generated locally from predefined conditions. No back-office access, wallet funds, or operator key are required."],
  ["Generated data", "Every requested combination has metadata, an image with the expected dimensions, and an expected test result. Invalid edition settings are rejected before data is used."],
  ["Preparation time", "Goal: reduce test preparation time by 98% or more compared with manual back-office uploads. Measure time saved as (manual time − automated time) / manual time × 100."],
  ["Valid creation", "The edition kind is standard or auction, payment methods match the prices, and the stored metadata and supply match the request."],
  ["Invalid requests", "Unsupported kinds, negative prices, inverted auction bounds, and repeated claims beyond the account limit are rejected."],
  ["Distribution", "Minting stays within supply limits. A simulated KRW order mints only after it is marked paid. Replaying the same bulk request mints no additional tokens."],
  ["Auctions", "Valid bids are recorded, outbid accounts are refunded, the winner receives the token at settlement, and an unsold token is returned."],
  ["Testnet gate", "Proposed gate before Kairos: all mock suites pass, including the local web combination suite. Kairos smoke then creates one airdrop edition and claims one token."],
  ["Skipped tests", "A skipped web test or a live smoke without an operator key is reported as SKIP and leaves that part unverified."],
  ["CI gate", "Default CI fails when test coverage drops below 80%, or when lint, type checks, or contract compilation fail."],
];

const STANDARDS: [string, string, string][] = [
  [
    "ISO/IEC 25010",
    "Product quality characteristics used to organize the test strategy.",
    "Functional suitability: generated data matches the requested conditions. Reliability: test data remains available independently of the back office. Security: mainnet blocking and operator keys. Performance efficiency: test preparation time and bulk claim time.",
  ],
  [
    "ISO/IEC/IEEE 29119",
    "Test documentation, test design techniques, and entry and exit criteria.",
    "Equivalence partitioning and boundary values for prices and supply; state transition testing for KRW orders and auctions; separate mock and Kairos exit criteria.",
  ],
  [
    "NIST combinatorial testing",
    "Covering arrays test interactions among several input parameters without running every possible combination.",
    "The batch generator produces every combination of distribution, image orientation, and resolution. Creation tests use a deterministic 3-way covering array, core combinations, and explicit boundary cases.",
  ],
  [
    "KIP-17 · ERC-721",
    "Kaia non-fungible token standard and the Ethereum token interface it follows.",
    "Contract artifact tests inspect the compiled token interface, including ownerOf and tokenURI. Lifecycle tests check minting and ownership on the mock chain.",
  ],
  [
    "JSON-RPC 2.0",
    "Request, response, and error format for remote procedure calls.",
    "The CLI and web factory drive mock chains through JSON-RPC. The read-only Kairos probe uses the public testnet RPC.",
  ],
];

const MODES: [string, string, string][] = [
  ["Offline generation", "CLI generate", "Writes metadata, images, and suggested test cases to local files without a back office or blockchain."],
  ["Public web UI", "Mock JSON-RPC", "Visitors create editions and run distribution cases. Purchases and claims change mock state only."],
  ["CLI mock", "Python mock chain", "Runs the demo, creates editions, and executes automated pytest suites without keys."],
  ["Kairos probe", "Public Kairos RPC, read-only", "Reads chain id and block number. It sends no transaction."],
  ["Kairos live", "CLI or manual GitHub workflow", "Deploys contracts and runs a smoke test on Kairos 1001 with a testnet-only operator key."],
  ["Kaia mainnet", "Chain id 8217", "Blocked in both mock and live paths."],
];

const GAPS = [
  "The batch generator exports local files. It does not upload them to the original back office or check that back office's frontend validation rules.",
  "The reduction in test preparation time is a target of 98% or more. A recorded comparison with manual preparation is not published here.",
  "Sale windows supplied with future= are written to metadata. Current create paths leave the on-chain sale window open.",
  "Mock transactions run a selector state machine. Automated contract tests inspect compiled artifacts and do not execute Solidity on an EVM.",
  "This site has no recorded Kairos deployment result. The Kairos probe only confirms that the public testnet responds.",
  "The Python and TypeScript mock chains are separate implementations and can drift. The web catalog can also drift from mock-chain state.",
  `The ${quality.combo.web} web create cases and additional web rejection cases require a local factory. Default CI does not start Next.js.`,
  "Mock JSON-RPC does not verify wallet signatures. KRW, bank, and mobile payments are simulated.",
];

function Table({
  id,
  title,
  columns,
  rows,
  badge,
  footer,
}: {
  id: string;
  title: string;
  columns: string[];
  rows: string[][];
  badge?: string;
  footer?: ReactNode;
}) {
  return (
    <section className="panel overflow-hidden" aria-labelledby={id}>
      <div className="panel-header">
        <h2 id={id} className="scroll-mt-24 text-lg">
          {title}
        </h2>
        {badge ? <span className="badge-neutral">{badge}</span> : null}
      </div>
      <div className="overflow-x-auto">
        <table className="data-table quality-table" role="table">
          <caption className="sr-only">{title}</caption>
          <thead role="rowgroup">
            <tr role="row">
              {columns.map((column) => (
                <th role="columnheader" scope="col" key={column}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => (
              <tr role="row" key={row[0]}>
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th role="rowheader" scope="row" key={columns[index]} className="font-medium">
                      {cell}
                    </th>
                  ) : (
                    <td role="cell" data-label={columns[index]} key={columns[index]}>
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer ? <div className="border-t border-line px-4 py-3 text-sm text-fg-secondary">{footer}</div> : null}
    </section>
  );
}

export default function QualityStrategy() {
  return (
    <div className="space-y-4">
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">§ Quality</p>
          <h1 className="mt-1 text-3xl md:text-4xl">NFT test data QA strategy</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-fg-secondary">
            How this project generates Kaia NFT test data and uses it to design and run tests: the problem, test suites,
            pass criteria, and quality references.
          </p>
          <nav aria-label="On this page" className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <a href="#problem-heading" className="link">Problem</a>
            <a href="#suites-heading" className="link">Suites</a>
            <a href="#criteria-heading" className="link">Pass criteria</a>
            <a href="#standards-heading" className="link">Quality rules</a>
            <a href="#modes-heading" className="link">Environments</a>
            <a href="#gaps-heading" className="link">Gaps</a>
          </nav>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="badge-neutral">Mock-first QA</span>
          <span className="badge-neutral">{quality.totalTests} collected tests</span>
        </div>
      </section>

      <section className="panel" aria-labelledby="problem-heading">
        <div className="panel-header">
          <h2 id="problem-heading" className="scroll-mt-24 text-lg">
            Problem and hypothesis
          </h2>
        </div>
        <div className="space-y-3 p-4 text-sm leading-6 text-fg-secondary">
          <p>
            Preparing NFT test data required uploading an image and entering edition details by hand in a back-office
            admin page shared by QA, product managers, and other teams. An image could fail frontend validation only
            after the upload attempt, wasting more time. If the back office had a problem, uploads stopped and testing
            was blocked.
          </p>
          <p>
            Hypothesis: if a CLI automatically combines payment methods, image resolutions and orientations, and claim
            limits into ready-to-use test data, QA can start designing and running tests immediately. The target is to
            reduce test preparation time by 98% or more and to prepare data independently of the back office.
          </p>
          <p>
            Verification: the <Link href="/#test-data" className="link">generated test data</Link> and visitor suite on
            the home page, combination tests for edition creation, lifecycle tests, and security tests. The 98% figure
            is the target for this project.
          </p>
        </div>
      </section>

      <Table id="suites-heading" title="Suites" columns={["Suite", "Location", "What it verifies"]} rows={SUITES} />
      <Table id="criteria-heading" title="Pass criteria" columns={["Rule", "Criterion"]} rows={CRITERIA} />
      <Table
        id="standards-heading"
        title="Referenced quality rules"
        columns={["Reference", "How it is used", "Mapping in this harness"]}
        rows={STANDARDS}
        badge="reference, not certification"
        footer={
          <>
            These references explain the quality language used here. Implementation details and test oracles are on the{" "}
            <Link href="/docs#strategy" className="link">Docs</Link> page.
          </>
        }
      />
      <Table id="modes-heading" title="Mock vs live paths" columns={["Mode", "Where it runs", "What it verifies"]} rows={MODES} />

    </div>
  );
}

export function QualityGaps() {
  return (
  <section className="panel" aria-labelledby="gaps-heading">
    <div className="panel-header">
      <h2 id="gaps-heading" className="scroll-mt-24 text-lg">
        Known gaps
      </h2>
    </div>
    <ul className="list-disc space-y-2 px-8 py-4 text-sm text-fg-secondary">
      {GAPS.map((gap) => (
        <li key={gap}>{gap}</li>
      ))}
    </ul>
  </section>
  );
}
