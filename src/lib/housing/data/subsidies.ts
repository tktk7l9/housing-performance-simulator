// Subsidy master (representative national programs; always update `lastUpdated` when an amount changes).
// Programs are revised every fiscal year: check the latest application guidelines.
// The national new-build programs share exclusiveGroup "national-new-build": one per house.
// Amounts checked on 2026-12-21, application periods on 2026-12-22, against the FY2026 programs
// (みらいエコ住宅2026事業 replaced 子育てグリーン住宅支援事業). Replace them once the FY2027 programs are announced.
// `applicationsCloseOn` is the last day any part of the program takes applications. Sources:
//   https://mirai-eco2026.mlit.go.jp/news/2026120101.html
//   https://zehweb.jp/house/
//   https://dr-battery.sii.or.jp/r7h/index.html

import type { SubsidyMaster } from "../types";

export const SUBSIDIES: SubsidyMaster[] = [
  {
    id: "mirai-eco-gx",
    name: "みらいエコ住宅2026事業（GX志向型住宅）",
    amount: 1_100_000,
    coldRegionAmount: { upToRegion: 4, amount: 1_250_000 },
    description:
      "断熱等級6以上＋再エネを除く一次エネ35%以上削減＋太陽光等の再エネ設備。全世帯が対象。交付申請は予算上限に達するまで、遅くとも2026年12月31日まで",
    requiredInsulation: "heat20-g2",
    requiresSolar: true,
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    applicationsCloseOn: "2026-12-31",
    lastUpdated: "2026-12-22",
    source: "国交省・環境省 みらいエコ住宅2026事業（mlit.go.jp 制度内容）",
  },
  {
    id: "mirai-eco-long-life",
    name: "みらいエコ住宅2026事業（長期優良住宅）",
    amount: 750_000,
    coldRegionAmount: { upToRegion: 4, amount: 800_000 },
    description:
      "長期優良住宅の認定。子育て世帯・若者夫婦世帯のみ。建替前の住宅を除却すると+20万円。交付申請は遅くとも2026年12月31日まで",
    requiredInsulation: "zeh",
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    applicationsCloseOn: "2026-12-31",
    lastUpdated: "2026-12-22",
    source: "国交省・環境省 みらいエコ住宅2026事業（mlit.go.jp 制度内容）",
  },
  {
    id: "mirai-eco-zeh",
    name: "みらいエコ住宅2026事業（ZEH水準住宅）",
    amount: 350_000,
    coldRegionAmount: { upToRegion: 4, amount: 400_000 },
    description:
      "断熱等級5＋一次エネ20%以上削減。子育て世帯・若者夫婦世帯のみ。除却で+20万円。注文住宅の交付申請は2026年9月30日で終了（分譲は12月31日まで）",
    requiredInsulation: "zeh",
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    applicationsCloseOn: "2026-12-31",
    lastUpdated: "2026-12-22",
    source: "国交省・環境省 みらいエコ住宅2026事業（mlit.go.jp 制度内容）",
  },
  {
    id: "zeh",
    name: "戸建住宅のZEH化支援事業（ZEH）",
    amount: 450_000,
    coldRegionAmount: { upToRegion: 3, amount: 550_000 },
    description: "ZEHの新築（断熱・省エネ＋太陽光）。ZEH+は80万円（1〜4地域90万円）。蓄電池は別途加算。単年度事業の受付は2026年12月11日で終了、複数年度事業は2027年1月8日17時まで（先着順）",
    requiredInsulation: "zeh",
    requiresSolar: true,
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    applicationsCloseOn: "2027-01-08",
    lastUpdated: "2026-12-22",
    source: "環境省 住宅の脱炭素化促進事業（令和8〜10年度）",
  },
  {
    id: "battery-doe",
    name: "家庭用蓄電池 導入支援（DR対応）",
    amount: 200_000,
    description:
      "DR対応蓄電池の導入（容量3kWh以上目安）。補助額は対象経費の10分の3以内・上限60万円で、ここでは目安額を使います。令和7年度補正の公募は予算に達して2026年5月29日に終了",
    requiredBatteryKwh: 3,
    regionScope: "national",
    applicationsCloseOn: "2026-05-29",
    lastUpdated: "2026-12-22",
    source: "SII 令和7年度補正 DR家庭用蓄電池事業（dr-battery.sii.or.jp）",
  },
];
