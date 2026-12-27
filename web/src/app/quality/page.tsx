import type { Metadata } from "next";
import QualityInventory from "@/components/QualityInventory";
import QualityStrategy from "@/components/QualityStrategy";

export const metadata: Metadata = {
  title: "Quality · Kaia Edition Factory",
  description: "NFT edition QA strategy, test suites, pass criteria, quality references, and a read-only Kairos probe.",
};

export default function QualityPage() {
  return (
    <div className="container-wide space-y-4 py-6">
      <QualityStrategy />
      <QualityInventory />
    </div>
  );
}
