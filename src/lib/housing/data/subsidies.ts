// Subsidy master (representative national programs; always update `lastUpdated` when an amount changes).
// Programs are revised every fiscal year: check the latest application guidelines.
// The national new-build programs share exclusiveGroup "national-new-build": one per house.
// Amounts and periods checked on 2026-12-28. みらいエコ・ストック2027事業 follows みらいエコ住宅2026事業: the cabinet
// approved it with the FY2027 budget on 2026-12-25, and the Diet has yet to pass it (`budgetProposal`). It covers
// houses whose foundation work starts on or after 2026-12-25 and that are finished on or after 2027-04-01. Set
// `applicationsCloseOn` and drop `budgetProposal` once applications open.
// `applicationsCloseOn` is the last day any part of the program takes applications. Sources:
//   https://www.mlit.go.jp/report/press/content/002052428.pdf (2027: tiers, amounts, requirements)
//   https://mirai-eco2026.mlit.go.jp/news/2026122102.html (2026: extra applications until 2027-03-31)
//   https://www.env.go.jp/content/000455126.pdf (ZEH grants from FY2027: continuing cases only)
//   https://zehweb.jp/house/
//   https://dr-battery.sii.or.jp/r7h/index.html

import type { SubsidyMaster } from "../types";

const MIRAI_ECO_2027 = "国交省・環境省 みらいエコ・ストック2027事業の概要（2026-12-25）";

export const SUBSIDIES: SubsidyMaster[] = [
  {
    id: "mirai-eco-gx-plus",
    name: "みらいエコ・ストック2027事業（GX志向型住宅＋）",
    amount: 1_100_000,
    coldRegionAmount: { upToRegion: 4, amount: 1_250_000 },
    description:
      "断熱等級6以上＋再エネを除く一次エネ35%以上削減＋太陽光を含めて115%以上削減＋HEMS。全世帯が対象。115%に届くかは、このシミュレーターでは判定していません",
    requiredInsulation: "heat20-g2",
    requiresSolar: true,
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    budgetProposal: true,
    lastUpdated: "2026-12-28",
    source: MIRAI_ECO_2027,
  },
  {
    id: "mirai-eco-gx",
    name: "みらいエコ・ストック2027事業（GX志向型住宅）",
    amount: 1_000_000,
    coldRegionAmount: { upToRegion: 4, amount: 1_150_000 },
    description:
      "断熱等級6以上＋再エネを除く一次エネ35%以上削減＋太陽光を含めて原則100%以上削減＋HEMS。全世帯が対象。寒冷地・多雪地域・狭小地には、太陽光の条件に例外があります",
    requiredInsulation: "heat20-g2",
    requiresSolar: true,
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    budgetProposal: true,
    lastUpdated: "2026-12-28",
    source: MIRAI_ECO_2027,
  },
  {
    id: "mirai-eco-zeh-plus",
    name: "みらいエコ・ストック2027事業（ZEH+・戸建て）",
    amount: 800_000,
    coldRegionAmount: { upToRegion: 4, amount: 900_000 },
    description:
      "断熱等級6以上＋再エネを除く一次エネ30%以上削減＋太陽光を含めて原則100%以上削減＋環境負荷を表示した建材。全世帯が対象。蓄電池は20万円以内の加算があります（ここでは含めていません）",
    requiredInsulation: "heat20-g2",
    requiresSolar: true,
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    budgetProposal: true,
    lastUpdated: "2026-12-28",
    source: MIRAI_ECO_2027,
  },
  {
    id: "mirai-eco-green-long-life",
    name: "みらいエコ・ストック2027事業（グリーン長期優良住宅・仮称）",
    amount: 850_000,
    coldRegionAmount: { upToRegion: 4, amount: 900_000 },
    description:
      "長期優良住宅の認定＋断熱等級6以上＋再エネを除く一次エネ30%以上削減。子育て世帯・若者夫婦世帯で、合計所得2,000万円以下。建替前の住宅を除却すると+10万円",
    requiredInsulation: "heat20-g2",
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    budgetProposal: true,
    lastUpdated: "2026-12-28",
    source: MIRAI_ECO_2027,
  },
  {
    id: "mirai-eco-long-life",
    name: "みらいエコ・ストック2027事業（長期優良住宅）",
    amount: 750_000,
    coldRegionAmount: { upToRegion: 4, amount: 800_000 },
    description:
      "長期優良住宅の認定（断熱等級5以上＋一次エネ20%以上削減）。子育て世帯・若者夫婦世帯で、合計所得2,000万円以下。戸建ては2027年6月末までの工事契約が条件。除却で+10万円。2026年12月24日までに着工した家は、同じ金額のみらいエコ住宅2026事業に2027年3月31日まで申請できます（予算上限まで）",
    requiredInsulation: "zeh",
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    budgetProposal: true,
    lastUpdated: "2026-12-28",
    source: MIRAI_ECO_2027,
  },
  {
    id: "mirai-eco-zeh",
    name: "みらいエコ住宅2026事業（ZEH水準住宅・分譲住宅の購入）",
    amount: 350_000,
    coldRegionAmount: { upToRegion: 4, amount: 400_000 },
    description:
      "断熱等級5＋一次エネ20%以上削減。子育て世帯・若者夫婦世帯のみ。除却で+20万円。注文住宅の交付申請は2026年9月30日で終了し、分譲住宅の購入は2027年3月31日まで（予算上限まで）。2027年の事業では、戸建てのZEH水準住宅は対象外です",
    requiredInsulation: "zeh",
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    applicationsCloseOn: "2027-03-31",
    lastUpdated: "2026-12-28",
    source: "国交省・環境省 みらいエコ住宅2026事業（追加受付のお知らせ 2026-12-21）",
  },
  {
    id: "zeh",
    name: "戸建住宅のZEH化支援事業（ZEH）",
    amount: 450_000,
    coldRegionAmount: { upToRegion: 3, amount: 550_000 },
    description: "ZEHの新築（断熱・省エネ＋太陽光）。ZEH+は80万円（1〜4地域90万円）。蓄電池は別途加算。単年度事業の受付は2026年12月11日で終了、複数年度事業は2027年1月8日17時まで（先着順）。2027年度の予算案では、採択済みの案件の継続分だけです",
    requiredInsulation: "zeh",
    requiresSolar: true,
    regionScope: "national",
    modes: ["new-build"],
    exclusiveGroup: "national-new-build",
    applicationsCloseOn: "2027-01-08",
    lastUpdated: "2026-12-28",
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
