"use client";

import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useHousingStore } from "@/store/housingStore";
import { isApplicationClosed, matchSubsidies, subsidyAmount, todayInJapan, toggleSubsidyId } from "@/lib/housing/subsidy";
import { POWER_CONDITIONER_EVERY_YEARS, SOLAR_INSPECTION_EVERY_YEARS } from "@/lib/housing/data/equipment";
import { Field } from "../Field";
import { StepShell } from "../StepShell";
import type { ElectricityRiseScenario } from "@/lib/housing/types";

export function EconomyStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const input = useHousingStore((s) => s.input);
  const updateInput = useHousingStore((s) => s.updateInput);
  const matched = matchSubsidies(input);
  const today = todayInJapan();

  const toggleSubsidy = (id: string) => {
    updateInput({ appliedSubsidyIds: toggleSubsidyId(input.appliedSubsidyIds, id) });
  };

  return (
    <StepShell title="経済条件" description="光熱費の単価・上昇シナリオ・補助金を設定します。" onBack={onBack} onNext={onNext}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field id="electricityPriceBuy" label="電気料金 単価" unit="円/kWh">
          <NumberInput
            id="electricityPriceBuy"
            min={10}
            max={80}
            value={input.electricityPriceBuy}
            unit="円/kWh"
            onValueChange={(n) => updateInput({ electricityPriceBuy: n })}
          />
        </Field>
        <Field id="gasPrice" label="ガス料金" unit="円/m³">
          <NumberInput
            id="gasPrice"
            min={50}
            max={500}
            value={input.gasPrice}
            unit="円/m³"
            onValueChange={(n) => updateInput({ gasPrice: n })}
          />
        </Field>
        <Field id="sellPriceFitEarly" label="FIT 売電単価（1〜4年目）" unit="円/kWh" hint="2026・2027年度に始めると24円">
          <NumberInput
            id="sellPriceFitEarly"
            min={0}
            value={input.sellPriceFitEarly}
            unit="円/kWh"
            onValueChange={(n) => updateInput({ sellPriceFitEarly: n })}
          />
        </Field>
        <Field id="sellPriceFit" label="FIT 売電単価（5〜10年目）" unit="円/kWh" hint="2026・2027年度に始めると8.3円">
          <NumberInput
            id="sellPriceFit"
            min={0}
            value={input.sellPriceFit}
            unit="円/kWh"
            onValueChange={(n) => updateInput({ sellPriceFit: n })}
          />
        </Field>
        <Field id="sellPricePostFit" label="卒FIT 売電単価" unit="円/kWh" hint="11年目以降">
          <NumberInput
            id="sellPricePostFit"
            min={0}
            value={input.sellPricePostFit}
            unit="円/kWh"
            onValueChange={(n) => updateInput({ sellPricePostFit: n })}
          />
        </Field>
      </div>

      <Field id="electricityRise" label="電気代 上昇シナリオ">
        <Select
          value={input.electricityRise}
          onValueChange={(v) => updateInput({ electricityRise: v as ElectricityRiseScenario })}
        >
          <SelectTrigger id="electricityRise">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="flat">横ばい（年 0%）</SelectItem>
            <SelectItem value="moderate">緩やかな上昇（年 +2%）</SelectItem>
            <SelectItem value="steep">急騰（年 +5%）</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3 hover:bg-muted/50">
        <Checkbox
          checked={input.includeUpkeep}
          onChange={(e) => updateInput({ includeUpkeep: e.target.checked })}
          aria-describedby="includeUpkeep-hint"
          className="mt-0.5"
        />
        <span className="flex flex-col gap-1">
          <span className="text-sm font-medium">太陽光と蓄電池の点検・交換の費用を入れる</span>
          <span id="includeUpkeep-hint" className="text-xs text-muted-foreground">
            点検は{SOLAR_INSPECTION_EVERY_YEARS}年ごと、パワコンと蓄電池の交換は{POWER_CONDITIONER_EVERY_YEARS}
            年ごとに、いまの価格で行う前提です。
          </span>
        </span>
      </label>

      <Field
        label="適用する補助金"
        hint="入力された性能・設備で受給可能性のある補助金です。実際の受給可否は公募要領で確認してください。"
      >
        <div className="flex flex-col gap-2">
          {matched.length === 0 && (
            <div className="text-sm text-muted-foreground">
              現在の仕様で自動マッチした補助金はありません。
            </div>
          )}
          {matched.map((s) => (
            <label key={s.id} className="flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/50">
              <Checkbox
                checked={input.appliedSubsidyIds.includes(s.id)}
                onChange={() => toggleSubsidy(s.id)}
                className="mt-0.5"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm">{s.name}</span>
                  <span className="font-mono text-sm">{subsidyAmount(s, input).toLocaleString()}円</span>
                </div>
                {isApplicationClosed(s, today) && (
                  <p className="text-xs font-medium mt-1">
                    受付終了（{s.applicationsCloseOn}）。金額は終了した制度のもので、次の制度では変わる可能性があります。
                  </p>
                )}
                {s.budgetProposal && (
                  <p className="text-xs font-medium mt-1">
                    予算案の段階です。国会で成立するまで金額が変わる可能性があり、申請の受付はまだ始まっていません。
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1">{s.description}</p>
                <p className="text-[11px] font-mono text-muted-foreground mt-1">
                  更新: {s.lastUpdated} / 出典: {s.source}
                </p>
              </div>
            </label>
          ))}
        </div>
      </Field>
    </StepShell>
  );
}
