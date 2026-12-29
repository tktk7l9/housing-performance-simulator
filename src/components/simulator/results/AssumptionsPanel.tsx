"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import type { SimulationOutput } from "@/lib/housing/types";
import { REGIONS } from "@/lib/housing/data/regions";
import { ANNUAL_HORIZONTAL_IRRADIANCE } from "@/lib/housing/data/solarIrradiance";
import {
  BATTERY_COST_PER_KWH,
  BATTERY_EVERY_YEARS,
  FUEL_CELL_ELECTRIC_EFFICIENCY,
  FUEL_CELL_HEAT_EFFICIENCY,
  FUEL_CELL_HOT_WATER_SHARE,
  HEATING_OPTIONS,
  POWER_CONDITIONER_COST_PER_KW,
  POWER_CONDITIONER_EVERY_YEARS,
  SOLAR_COST_PER_KW,
  SOLAR_INSPECTION_COST,
  SOLAR_INSPECTION_EVERY_YEARS,
  WATER_HEATERS,
  type WaterHeaterData,
} from "@/lib/housing/data/equipment";

const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

function waterHeaterEfficiency(heater: WaterHeaterData): string {
  if (heater.energy !== "hybrid") return `効率 ${heater.efficiency}`;
  return `発電 ${percent(FUEL_CELL_ELECTRIC_EFFICIENCY)}・給湯 ${percent(FUEL_CELL_HEAT_EFFICIENCY)}、` +
    `お湯の${percent(FUEL_CELL_HOT_WATER_SHARE)}を燃料電池、残りをガス給湯でつくる想定`;
}

export function AssumptionsPanel({ output }: { output: SimulationOutput }) {
  const a = output.assumptions;
  const { sellPriceFitEarly, sellPriceFit, sellPricePostFit, includeUpkeep } = output.inputAtCalc;
  const region = REGIONS[output.inputAtCalc.region];
  const wh = WATER_HEATERS[output.inputAtCalc.waterHeater];
  const heat = HEATING_OPTIONS[output.inputAtCalc.heating];

  return (
    <Accordion type="multiple" className="w-full">
      <AccordionItem value="general">
        <AccordionTrigger>計算の前提（一般）</AccordionTrigger>
        <AccordionContent>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>居住年数: <span className="font-mono">{output.inputAtCalc.livingYears} 年</span></li>
            <li>電気代上昇率: <span className="font-mono">年 {a.electricityRisePercent}%</span></li>
            <li>
              売電単価: <span className="font-mono">{a.fitEarlyYears} 年目まで {sellPriceFitEarly} 円、{a.fitYears} 年目まで {sellPriceFit} 円、その後 {sellPricePostFit} 円/kWh</span>
            </li>
            <li>太陽光 損失係数: <span className="font-mono">{a.solarLossFactor}</span></li>
            <li>その他家電: <span className="font-mono">{a.otherKwhPerPersonYear} kWh/人/年</span></li>
            <li>CO2 係数 電力: <span className="font-mono">{a.co2EmissionFactorElectricity} kg-CO2/kWh</span></li>
            <li>CO2 係数 ガス: <span className="font-mono">{a.co2EmissionFactorGas} kg-CO2/m³</span></li>
            <li>太陽光 単価: <span className="font-mono">{SOLAR_COST_PER_KW.toLocaleString()} 円/kW</span>（2025年に設置した新築の平均。経済産業省 調達価格等算定委員会 2026年2月）</li>
            <li>蓄電池 単価: <span className="font-mono">{BATTERY_COST_PER_KWH.toLocaleString()} 円/kWh</span></li>
          </ul>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="region">
        <AccordionTrigger>地域・気象データ</AccordionTrigger>
        <AccordionContent>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>地域区分: <span className="font-mono">{region.name}（{region.representative}）</span></li>
            <li>暖房デグリーデー (HDD18): <span className="font-mono">{region.hdd18} ℃·日</span></li>
            <li>冷房デグリーデー (CDD24): <span className="font-mono">{region.cdd24} ℃·日</span></li>
            <li>水平面年間日射量: <span className="font-mono">{ANNUAL_HORIZONTAL_IRRADIANCE[output.inputAtCalc.region]} kWh/m²</span></li>
          </ul>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="equipment">
        <AccordionTrigger>機器効率</AccordionTrigger>
        <AccordionContent>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>給湯: <span className="font-mono">{wh.name}（{waterHeaterEfficiency(wh)}）</span></li>
            <li>暖冷房: <span className="font-mono">{heat.name}（COP暖 {heat.copHeating} / 冷 {heat.copCooling}）</span></li>
          </ul>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="caveats">
        <AccordionTrigger>注意点・未計上項目</AccordionTrigger>
        <AccordionContent>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li>本ツールは特定メーカー・商品を推奨しません。機器カテゴリと公開効率値のみで試算しています。</li>
            {includeUpkeep ? (
              <li>
                太陽光の点検（{SOLAR_INSPECTION_EVERY_YEARS}年ごとに {SOLAR_INSPECTION_COST.toLocaleString()} 円）、パワコンの交換（
                {POWER_CONDITIONER_EVERY_YEARS}年ごとに {POWER_CONDITIONER_COST_PER_KW.toLocaleString()} 円/kW）、蓄電池の交換（{BATTERY_EVERY_YEARS}
                年ごとに設置時と同じ価格）を累計に入れています。時期も価格も目安で、将来の値下がりは見込んでいません。
              </li>
            ) : (
              <li>太陽光の点検とパワコンの交換、蓄電池の交換の費用は累計に入れていません。「経済条件」で入れられます。</li>
            )}
            <li>
              {output.inputAtCalc.mode === "renovation"
                ? "給湯機器と暖冷房は、現状と違う種類に替えるときだけ、その費用を初期費用に入れています。同じ種類のまま古くなって買い替える費用は入れていません。"
                : "給湯器やエアコンの交換は、どの仕様でも必要になるため入れていません。"}
            </li>
            {output.inputAtCalc.mode === "renovation" && (
              <li>
                内窓と窓交換の効果は、外皮の約11%が窓の標準的な家（国の簡易計算の住戸）として、いまの窓と工事後の窓の熱貫流率（日本サッシ協会の値など）の差から計算しています。
              </li>
            )}
            <li>投資回収は、累計が基準を下回り、期間の終わりまで基準より安いままになる時点です。</li>
            <li>実際の光熱費は気象・生活パターン・実機効率で大きく変動します。本試算は意思決定の比較材料です。</li>
            <li>補助金は年度ごとに改訂されます。金額は2027年度の予算案と2026年度の公募要領（2026-12-28確認）に基づく目安で、世帯の要件や着工・契約・申請の期限があります。予算案の段階の制度と、受付が終了した制度は、その旨を表示します。国の新築向け補助は1戸につき1つだけ適用します。最新の公募要領で確認してください。</li>
          </ul>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
