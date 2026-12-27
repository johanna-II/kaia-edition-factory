"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import manifest from "../../public/test-data/manifest.json";

const DISTRIBUTIONS = [
  ["all", "All distribution types"],
  ["kaia", "KAIA payment"],
  ["bank", "Bank payment"],
  ["mobile", "Mobile payment"],
  ["kaia-bank", "KAIA + bank"],
  ["kaia-mobile", "KAIA + mobile"],
  ["airdrop", "One-time airdrop"],
  ["auction", "Auction"],
] as const;

export default function GeneratedTestData() {
  const [distribution, setDistribution] = useState("all");
  const [orientation, setOrientation] = useState("all");
  const [resolution, setResolution] = useState("all");

  const cases = manifest.cases.filter(
    (item) =>
      (distribution === "all" || item.distribution === distribution) &&
      (orientation === "all" || item.orientation === orientation) &&
      (resolution === "all" || item.resolution === resolution),
  );
  const [expanded, setExpanded] = useState(false);
  const unfiltered = distribution === "all" && orientation === "all" && resolution === "all";
  const preview = unfiltered
    ? cases.filter(
        (item, index) => cases.findIndex((other) => other.distribution === item.distribution) === index,
      ).slice(0, 6)
    : cases.slice(0, 6);
  const visible = expanded ? cases : preview;

  return (
    <section id="test-data" className="panel scroll-mt-24" aria-labelledby="test-data-heading">
      <div className="panel-header">
        <div>
          <h2 id="test-data-heading" className="text-lg">
            Generated test data
          </h2>
          <p className="mt-1 text-sm text-fg-secondary">
            7 distribution types × 3 image orientations × 2 resolutions = {manifest.count} ready-to-use data sets.
          </p>
        </div>
        <a href="/test-data/kaia-test-data.zip" download className="btn-primary">
          Download all {manifest.count} data sets
        </a>
      </div>
      <div className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">
            <span className="field-label">Distribution</span>
            <select className="field w-full" value={distribution} onChange={(e) => setDistribution(e.target.value)}>
              {DISTRIBUTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="field-label">Orientation</span>
            <select className="field w-full" value={orientation} onChange={(e) => setOrientation(e.target.value)}>
              <option value="all">All orientations</option>
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
              <option value="square">Square</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="field-label">Resolution</span>
            <select className="field w-full" value={resolution} onChange={(e) => setResolution(e.target.value)}>
              <option value="all">All resolutions</option>
              <option value="standard">Standard</option>
              <option value="high">High</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-fg-secondary" aria-live="polite">
            Showing {visible.length} of {cases.length} matching data sets.
          </p>
          {cases.length > 6 && (
            <button type="button" className="link text-xs" onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show fewer" : `Show all ${cases.length}`}
            </button>
          )}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <li key={item.id} className="flex min-w-0 gap-3 rounded-md border border-line p-3">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded bg-sunken">
                <img
                  src={`/test-data/${item.orientation}-standard.png`}
                  alt={`${item.orientation} test image`}
                  className="max-h-20 max-w-20 object-contain"
                />
              </div>
              <div className="min-w-0 text-sm">
                <p className="font-medium">
                  {DISTRIBUTIONS.find(([value]) => value === item.distribution)?.[1]}
                </p>
                <p className="mt-1 font-mono text-xs text-fg-secondary">
                  {item.orientation} · {item.width}×{item.height}
                </p>
                <p className="mt-1 text-xs leading-5 text-fg-secondary">{item.expected}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="border-t border-line pt-3 text-sm text-fg-secondary">
          <p>
            Generate the same data locally with one command. The output includes metadata JSON, image files, a JSON
            manifest, and a CSV of suggested test cases.
          </p>
          <pre className="code-block mt-2">python -m edition generate --out test-data</pre>
        </div>
      </div>
    </section>
  );
}
