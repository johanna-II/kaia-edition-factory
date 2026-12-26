import type { Metadata } from "next";
import QualityInventory from "@/components/QualityInventory";

export const metadata: Metadata = {
  title: "Quality · Kaia Edition Factory",
  description: "Pytest inventory, create combinatorial sizes, design guards, and a read-only Kairos probe.",
};

export default function QualityPage() {
  return <QualityInventory />;
}
