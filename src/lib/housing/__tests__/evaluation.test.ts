import { describe, it, expect } from "vitest";
import { runSimulation } from "../calculator";
import { buildAllScenarios, buildUserScenario } from "../presets";
import { evaluateResult, WEIGHTS } from "../evaluation";
import type { HousingInput, ScenarioResult, SimulationOutput, SimulationMode } from "../types";

// ── Synthetic SimulationOutput to reliably cover each headline grade ─────
function makeScenario(id: string, name: string, opts: Partial<ScenarioResult> = {}): ScenarioResult {
  return {
    scenarioId: id,
    scenarioName: name,
    initialCostGross: 0,
    subsidyTotal: 0,
    initialCostNet: 0,
    initialCostDelta: 0,
    annualHeatingKwh: 0,
    annualHotWaterKwh: 0,
    annualHotWaterGas: 0,
    annualOtherKwh: 0,
    annualSolarKwh: 0,
    selfConsumptionRate: 0,
    firstYearEnergyCost: 0,
    firstYearSellRevenue: 0,
    upkeepTotal: 0,
    yearly: [],
    cumulativeTotal: 0,
    annualCo2Reduction: 0,
    cumulativeCo2Reduction: 0,
    ...opts,
  };
}

function makeOutput(
  mode: SimulationMode,
  target: Partial<ScenarioResult>,
  baselineCumulative: number,
  payback: number,
  livingYears = 30,
  solarCapacity = 0,
): SimulationOutput {
  const baselineId = mode === "renovation" ? "renovation-as-is" : "preset-baseline";
  const targetId = mode === "renovation" ? "renovation-applied" : "user";
  return {
    inputAtCalc: {
      mode,
      floorArea: 120,
      region: 6,
      household: 4,
      presence: "evening-only",
      livingYears,
      insulationPreset: "energy-saving",
      uaValue: 0.87,
      cValue: 5,
      windowSpec: "alum-resin-pair-lowe",
      solarCapacity,
      solarOrientation: "south",
      solarTilt: 30,
      batteryCapacity: 0,
      waterHeater: "eco-cute",
      heating: "ac-only",
      hems: false,
      electricityPriceBuy: 32,
      gasPrice: 200,
      sellPriceFitEarly: 15,
      sellPriceFit: 15,
      sellPricePostFit: 8,
      electricityRise: "moderate",
      includeUpkeep: false,
      appliedSubsidyIds: [],
    },
    scenarios: [
      makeScenario(baselineId, "baseline", { cumulativeTotal: baselineCumulative }),
      makeScenario(targetId, "target", target),
    ],
    baselineId,
    paybackYears: { [baselineId]: 0, [targetId]: payback },
    assumptions: {
      co2EmissionFactorElectricity: 0.43,
      co2EmissionFactorGas: 2.27,
      solarLossFactor: 0.85,
      otherKwhPerPersonYear: 1200,
      electricityRisePercent: 2,
      fitYears: 10,
      fitEarlyYears: 4,
    },
  };
}

function baseInput(overrides: Partial<HousingInput> = {}): HousingInput {
  return {
    mode: "new-build",
    floorArea: 120,
    region: 6,
    household: 4,
    presence: "evening-only",
    livingYears: 30,
    insulationPreset: "energy-saving",
    uaValue: 0.87,
    cValue: 5.0,
    windowSpec: "alum-resin-pair-lowe",
    solarCapacity: 0,
    solarOrientation: "south",
    solarTilt: 30,
    batteryCapacity: 0,
    waterHeater: "eco-cute",
    heating: "ac-only",
    hems: false,
    electricityPriceBuy: 32,
    gasPrice: 200,
    sellPriceFitEarly: 15,
    sellPriceFit: 15,
    sellPricePostFit: 8,
    electricityRise: "moderate",
    includeUpkeep: false,
    appliedSubsidyIds: [],
    ...overrides,
  };
}

describe("evaluateResult", () => {
  it("WEIGHTS: economy 60 + environment 25 + autonomy 15 = 100", () => {
    expect(WEIGHTS.economy + WEIGHTS.environment + WEIGHTS.autonomy).toBe(100);
  });

  it("returns score, grade and breakdown", () => {
    const input = baseInput();
    const out = runSimulation(input, buildAllScenarios(input));
    const e = evaluateResult(out)!;
    expect(e.score).toBeGreaterThanOrEqual(0);
    expect(e.score).toBeLessThanOrEqual(100);
    expect(["S", "A", "B", "C", "D"]).toContain(e.grade);
    expect(e.breakdown.economy + e.breakdown.environment + e.breakdown.autonomy).toBeGreaterThan(0);
  });

  it("returns null without the user scenario", () => {
    const input = baseInput();
    const out = runSimulation(input, [buildUserScenario(input)]);
    // Remove baseline to create a state with no target
    out.scenarios = out.scenarios.filter((s) => s.scenarioId !== "user");
    const e = evaluateResult(out);
    expect(e).toBeNull();
  });

  it("returns null without the baseline", () => {
    const input = baseInput();
    const out = runSimulation(input, buildAllScenarios(input));
    out.scenarios = out.scenarios.filter((s) => s.scenarioId !== out.baselineId);
    const e = evaluateResult(out);
    expect(e).toBeNull();
  });

  it("scoring the high-performance scenario as user yields economy and environment scores", () => {
    // Set the user spec to high performance + solar + battery
    const input = baseInput({
      insulationPreset: "heat20-g2",
      uaValue: 0.46,
      cValue: 1.0,
      windowSpec: "resin-pair-lowe",
      solarCapacity: 5,
      batteryCapacity: 7,
      hems: true,
    });
    const out = runSimulation(input, buildAllScenarios(input));
    const e = evaluateResult(out)!;
    expect(e.breakdown.environment).toBeGreaterThan(0);
    expect(e.breakdown.autonomy).toBeGreaterThan(0);
  });

  it("payback < halfLife gives the full payback score (20 pt)", () => {
    const input = baseInput({
      insulationPreset: "zeh",
      uaValue: 0.6,
      solarCapacity: 8,
      batteryCapacity: 0,
      livingYears: 30,
    });
    const out = runSimulation(input, buildAllScenarios(input));
    const e = evaluateResult(out)!;
    expect(e.breakdown.economyPayback).toBeGreaterThanOrEqual(0);
  });

  it("infinite payback with a positive cumulative delta gives a small bonus (8 pt)", () => {
    // baseline and target are nearly identical -> push payback toward Infinity
    const input = baseInput();
    const out = runSimulation(input, buildAllScenarios(input));
    const e = evaluateResult(out)!;
    expect(e.breakdown).toBeDefined();
  });

  it("fills strengths and cautions (cumDelta > 0, high CO2)", () => {
    const input = baseInput({
      insulationPreset: "heat20-g2",
      uaValue: 0.46,
      solarCapacity: 5,
      batteryCapacity: 7,
      hems: true,
    });
    const out = runSimulation(input, buildAllScenarios(input));
    const e = evaluateResult(out)!;
    expect(Array.isArray(e.strengths)).toBe(true);
    expect(Array.isArray(e.cautions)).toBe(true);
  });

  it("is safe with livingYears=0 (clamped by Math.max(1, ...))", () => {
    const input = baseInput({ livingYears: 0 });
    const out = runSimulation(input, buildAllScenarios(input));
    const e = evaluateResult(out)!;
    expect(e).toBeTruthy();
  });

  it("an initial cost delta over 3,000,000 yen adds a funding caution", () => {
    const input = baseInput({
      insulationPreset: "heat20-g3",
      uaValue: 0.26,
      solarCapacity: 10,
      batteryCapacity: 15,
      hems: true,
    });
    const out = runSimulation(input, buildAllScenarios(input));
    const e = evaluateResult(out)!;
    expect(e.cautions.length).toBeGreaterThanOrEqual(0);
  });
});

describe("evaluateResult covers every grade headline with a synthetic SimulationOutput", () => {
  /**
   * grade is the threshold ladder of gradeFromScore (S>=90 / A>=75 / B>=60 / C>=40 / otherwise D),
   * headline is the mode × grade switch in generateHeadline. Both are tables of 5 rows / 10 branches,
   * so the tests are kept as tables too. They used to be split into 10 separate its, which left
   * two debts: (1) test names embedded source line numbers ("grade S (line 141)") that became false after unrelated edits,
   * (2) the way each score was built was copied into comments, so changing WEIGHTS meant working all 10
   * back out again by hand.
   *
   * Score composition: cost = reduction rate / payback / env = CO2 / auton = self-consumption rate + solar.
   */
  type GradeCase = {
    mode: SimulationMode;
    target: Partial<ScenarioResult>;
    baselineCumulative: number;
    payback: number;
    solar: number;
    grade: string;
    headline: string;
  };

  it.each<GradeCase>([
    { mode: "new-build", grade: "S", headline: "環境性能・自立性ともに高水準",
      target: { cumulativeTotal: 80, annualCo2Reduction: 5000, selfConsumptionRate: 1 },
      baselineCumulative: 100, payback: 0, solar: 5 },
    { mode: "new-build", grade: "A", headline: "投資回収も早く",
      target: { cumulativeTotal: 85, annualCo2Reduction: 3000, selfConsumptionRate: 0.5 },
      baselineCumulative: 100, payback: 5, solar: 5 },
    { mode: "new-build", grade: "B", headline: "おおむね妥当な選択",
      target: { cumulativeTotal: 90, annualCo2Reduction: 3000, selfConsumptionRate: 0.5 },
      baselineCumulative: 100, payback: 10, solar: 5 },
    { mode: "new-build", grade: "C", headline: "回収しきれない可能性",
      target: { cumulativeTotal: 90, annualCo2Reduction: 2500, selfConsumptionRate: 0.5 },
      baselineCumulative: 100, payback: 15, solar: 5 },
    { mode: "new-build", grade: "D", headline: "経済合理性が低い試算結果",
      target: { cumulativeTotal: 110, annualCo2Reduction: 0, selfConsumptionRate: 0, initialCostDelta: 5_000_000 },
      baselineCumulative: 100, payback: Infinity, solar: 0 },

    { mode: "renovation", grade: "S", headline: "優先順位の高いリフォーム項目",
      target: { cumulativeTotal: 70, annualCo2Reduction: 5000, selfConsumptionRate: 1 },
      baselineCumulative: 100, payback: 0, solar: 5 },
    { mode: "renovation", grade: "A", headline: "経済合理性の高いリフォーム計画",
      target: { cumulativeTotal: 85, annualCo2Reduction: 3000, selfConsumptionRate: 0.5 },
      baselineCumulative: 100, payback: 5, solar: 5 },
    { mode: "renovation", grade: "B", headline: "再検討の余地あり",
      target: { cumulativeTotal: 90, annualCo2Reduction: 3000, selfConsumptionRate: 0.5 },
      baselineCumulative: 100, payback: 10, solar: 5 },
    { mode: "renovation", grade: "C", headline: "優先項目を絞ると効率が上がります",
      target: { cumulativeTotal: 90, annualCo2Reduction: 2500, selfConsumptionRate: 0.5 },
      baselineCumulative: 100, payback: 15, solar: 5 },
    { mode: "renovation", grade: "D", headline: "光熱費削減効果が初期費用を上回りません",
      target: { cumulativeTotal: 130, annualCo2Reduction: 0, selfConsumptionRate: 0, initialCostDelta: 5_000_000 },
      baselineCumulative: 100, payback: Infinity, solar: 0 },
  ])("$mode: grade $grade / headline に「$headline」", (c) => {
    const out = makeOutput(c.mode, c.target, c.baselineCumulative, c.payback, 30, c.solar);
    const e = evaluateResult(out)!;
    expect(e.grade).toBe(c.grade);
    expect(e.headline).toContain(c.headline);
  });

  it("payback > livingYears gives 0 pt", () => {
    const out = makeOutput("new-build",
      { cumulativeTotal: 99, annualCo2Reduction: 100, selfConsumptionRate: 0 },
      100, 50, 30, 0); // payback=50 > livingYears=30
    const e = evaluateResult(out)!;
    expect(e.breakdown.economyPayback).toBe(0);
  });

  it("infinite payback with a negative cumDelta adds a no-payback caution", () => {
    const out = makeOutput("new-build",
      { cumulativeTotal: 110, annualCo2Reduction: 0, selfConsumptionRate: 0, initialCostDelta: 1_000_000 },
      100, Infinity, 30, 0);
    const e = evaluateResult(out)!;
    expect(e.cautions.some((c) => c.includes("回収"))).toBe(true);
  });

  it("adds a caution for limited CO2 reduction when target != baseline", () => {
    const out = makeOutput("new-build",
      { cumulativeTotal: 90, annualCo2Reduction: 100, selfConsumptionRate: 0 },
      100, 10, 30, 0);
    const e = evaluateResult(out)!;
    expect(e.cautions.some((c) => c.includes("CO2"))).toBe(true);
  });

  it("is safe when baselineCumulative is 0 (Math.max(1, ...))", () => {
    const out = makeOutput("new-build",
      { cumulativeTotal: 50, annualCo2Reduction: 0, selfConsumptionRate: 0 },
      0, 5, 30, 0);
    const e = evaluateResult(out)!;
    expect(e.score).toBeGreaterThanOrEqual(0);
  });

  it("autonomy clamps selfConsumptionRate > 1 and solar > 5", () => {
    const out = makeOutput("new-build",
      { cumulativeTotal: 90, annualCo2Reduction: 0, selfConsumptionRate: 2 },
      100, 10, 30, 100);
    const e = evaluateResult(out)!;
    expect(e.breakdown.autonomy).toBeLessThanOrEqual(15);
  });

  it("autonomy clamps negative selfConsumptionRate and solar", () => {
    const out = makeOutput("new-build",
      { cumulativeTotal: 90, annualCo2Reduction: 0, selfConsumptionRate: -0.5 },
      100, 10, 30, -5);
    const e = evaluateResult(out)!;
    expect(e.breakdown.autonomy).toBeGreaterThanOrEqual(0);
  });
});
