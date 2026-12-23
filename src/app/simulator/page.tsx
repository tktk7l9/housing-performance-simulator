import type { Metadata } from "next";
import { SimulatorApp } from "@/components/simulator/SimulatorApp";

export const metadata: Metadata = {
  title: "シミュレーター",
  description:
    "断熱・気密・窓・太陽光・蓄電池・給湯などの条件を入力して、初期費用、1年目の光熱費、投資回収の年数、CO2 削減量を比べる画面。新築と既築リフォームに対応。",
  // Its own canonical (resolved against metadataBase), not the home page's.
  alternates: {
    canonical: "/simulator",
    languages: { ja: "/simulator" },
  },
};

export default function SimulatorPage() {
  return <SimulatorApp />;
}
