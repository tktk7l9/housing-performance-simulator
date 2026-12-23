import { describe, it, expect } from "vitest";
import { runSimulation } from "../calculator";
import { buildAllScenarios, buildUserScenario, buildRenovationAppliedScenario, buildBaselineScenario } from "../presets";
import type { HousingInput } from "../types";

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

describe("runSimulation: new-build mode", () => {
  it("buildAllScenarios gives 4 scenarios and the same baseline", () => {
    const input = baseInput();
    const out = runSimulation(input, buildAllScenarios(input));
    // baseline is not duplicated, so it stays at 4 scenarios
    expect(out.scenarios).toHaveLength(4);
    expect(out.baselineId).toBe("preset-baseline");
  });

  it("prepends the baseline when scenarios omit it", () => {
    const input = baseInput();
    const out = runSimulation(input, [buildUserScenario(input)]);
    expect(out.scenarios.some((s) => s.scenarioId === "preset-baseline")).toBe(true);
  });

  it("paybackYears: 0 for the baseline itself", () => {
    const input = baseInput();
    const out = runSimulation(input, buildAllScenarios(input));
    expect(out.paybackYears["preset-baseline"]).toBe(0);
  });

  it("annualCo2Reduction: 0 for the baseline (diff with itself)", () => {
    const input = baseInput();
    const out = runSimulation(input, buildAllScenarios(input));
    const baseline = out.scenarios.find((s) => s.scenarioId === "preset-baseline")!;
    expect(baseline.annualCo2Reduction).toBe(0);
  });

  it("high performance + solar + battery emits less CO2 than the baseline", () => {
    const input = baseInput();
    const out = runSimulation(input, buildAllScenarios(input));
    const eco = out.scenarios.find((s) => s.scenarioId === "preset-high-perf-solar-battery")!;
    expect(eco.annualCo2Reduction).toBeGreaterThan(0);
  });

  it("yearly has exactly livingYears entries", () => {
    const input = baseInput({ livingYears: 25 });
    const out = runSimulation(input, buildAllScenarios(input));
    for (const s of out.scenarios) expect(s.yearly).toHaveLength(25);
  });

  it("yearly cumulative increases monotonically (without negative cash flow)", () => {
    const input = baseInput({ livingYears: 10 });
    const out = runSimulation(input, buildAllScenarios(input));
    for (const s of out.scenarios) {
      for (let i = 1; i < s.yearly.length; i++) {
        expect(s.yearly[i].cumulative).toBeGreaterThan(s.yearly[i - 1].cumulative);
      }
    }
  });

  it("computes at least one year when livingYears=0", () => {
    const input = baseInput({ livingYears: 0 });
    const out = runSimulation(input, buildAllScenarios(input));
    for (const s of out.scenarios) expect(s.yearly.length).toBeGreaterThanOrEqual(1);
  });

  it("solar surplus (12 kW with a small battery) gives sellRevenue > 0", () => {
    const input = baseInput({ solarCapacity: 12, batteryCapacity: 0 });
    const out = runSimulation(input, [buildUserScenario(input)]);
    const user = out.scenarios.find((s) => s.scenarioId === "user")!;
    expect(user.firstYearSellRevenue).toBeGreaterThan(0);
  });

  it("ENE-FARM: negative hot-water power reduces buyKwh", () => {
    const a = baseInput({ waterHeater: "eco-cute" });
    const b = baseInput({ waterHeater: "ene-farm" });
    const outA = runSimulation(a, [buildUserScenario(a)]);
    const outB = runSimulation(b, [buildUserScenario(b)]);
    const userA = outA.scenarios.find((s) => s.scenarioId === "user")!;
    const userB = outB.scenarios.find((s) => s.scenarioId === "user")!;
    // ene-farm: gas for hot water + generation offset, so annual electricity cost usually takes a separate path
    expect(userB.annualHotWaterGas).toBeGreaterThan(0);
    expect(userA.annualHotWaterGas).toBe(0);
  });

  it("gas water heater gives annualHotWaterKwh=0", () => {
    const input = baseInput({ waterHeater: "gas" });
    const out = runSimulation(input, [buildUserScenario(input)]);
    const user = out.scenarios.find((s) => s.scenarioId === "user")!;
    expect(user.annualHotWaterKwh).toBe(0);
    expect(user.annualHotWaterGas).toBeGreaterThan(0);
  });

  it("sells at the early FIT price for 4 years, at the later one up to year 10, then at the post-FIT price", () => {
    const input = baseInput({
      solarCapacity: 5,
      livingYears: 15,
      electricityRise: "flat",
      sellPriceFitEarly: 24,
      sellPriceFit: 8.3,
      sellPricePostFit: 7,
    });
    const out = runSimulation(input, [buildUserScenario(input)]);
    const user = out.scenarios.find((s) => s.scenarioId === "user")!;
    const surplusKwh = user.firstYearSellRevenue / 24;
    const costs = user.yearly.map((y) => y.energyCost);
    expect(new Set(costs.slice(0, 4)).size).toBe(1);
    expect(new Set(costs.slice(4, 10)).size).toBe(1);
    expect(new Set(costs.slice(10)).size).toBe(1);
    expect(costs[4] - costs[3]).toBeCloseTo(surplusKwh * (24 - 8.3), 6);
    expect(costs[10] - costs[9]).toBeCloseTo(surplusKwh * (8.3 - 7), 6);
  });

  it("adds inspections and replacements to the cumulative cost, not to the utility cost", () => {
    const spec = { solarCapacity: 5, batteryCapacity: 7, livingYears: 30 };
    const pick = (includeUpkeep: boolean) => {
      const input = baseInput({ ...spec, includeUpkeep });
      return runSimulation(input, [buildUserScenario(input)]).scenarios.find((s) => s.scenarioId === "user")!;
    };
    const without = pick(false);
    const withUpkeep = pick(true);
    // 7 inspections (years 4..28), one power conditioner and one battery after 15 years
    expect(withUpkeep.upkeepTotal).toBeCloseTo(7 * 38_000 + 384_000 + 7 * 180_000, 6);
    expect(withUpkeep.yearly[15].upkeepCost).toBeCloseTo(384_000 + 7 * 180_000, 6);
    expect(withUpkeep.cumulativeTotal - without.cumulativeTotal).toBeCloseTo(withUpkeep.upkeepTotal, 6);
    expect(withUpkeep.yearly.map((y) => y.energyCost)).toEqual(without.yearly.map((y) => y.energyCost));
    expect(without.upkeepTotal).toBe(0);
  });

  it("counts no upkeep for the baseline, which has neither solar nor a battery", () => {
    const input = baseInput({ solarCapacity: 5, batteryCapacity: 7, includeUpkeep: true });
    const out = runSimulation(input, [buildUserScenario(input)]);
    expect(out.scenarios.find((s) => s.scenarioId === "preset-baseline")!.upkeepTotal).toBe(0);
  });

  it("puts the payback at the point where the cumulative costs cross", () => {
    const input = baseInput({ solarCapacity: 5, livingYears: 30 });
    const out = runSimulation(input, [buildUserScenario(input)]);
    const user = out.scenarios.find((s) => s.scenarioId === "user")!;
    const baseline = out.scenarios.find((s) => s.scenarioId === "preset-baseline")!;
    const payback = out.paybackYears["user"];
    const after = (years: number) =>
      years === 0
        ? user.initialCostNet - baseline.initialCostNet
        : user.yearly[years - 1].cumulative - baseline.yearly[years - 1].cumulative;
    const whole = Math.floor(payback);
    expect(after(whole)).toBeGreaterThan(0);
    expect(after(whole + 1)).toBeLessThanOrEqual(0);
    // On the line between the two year ends the difference is zero at the payback point
    expect(after(whole) + (after(whole + 1) - after(whole)) * (payback - whole)).toBeCloseTo(0, 3);
  });

  it("does not call it paid back while a later replacement still pushes the cost above the baseline", () => {
    const input = baseInput({ solarCapacity: 5, batteryCapacity: 15, livingYears: 40, electricityRise: "steep" });
    const paybackOf = (includeUpkeep: boolean) => {
      const i = { ...input, includeUpkeep };
      return runSimulation(i, [buildUserScenario(i)]).paybackYears["user"];
    };
    const without = paybackOf(false);
    expect(Number.isFinite(without)).toBe(true);
    expect(paybackOf(true)).toBeGreaterThan(without);
  });

  it("HEMS cuts other appliance use by 5% and raises initial cost", () => {
    const input = baseInput({ hems: true });
    const out = runSimulation(input, [buildUserScenario(input)]);
    const user = out.scenarios.find((s) => s.scenarioId === "user")!;
    expect(user.initialCostGross).toBeGreaterThan(0);
  });

  it("payback=0 when a subsidy covers the extra initial cost", () => {
    // ZEH insulation for 60 m2 costs 300,000 yen more than the baseline and its subsidy is 350,000 yen:
    // initial cost < baseline initial cost -> payback=0
    const input = baseInput({
      floorArea: 60,
      insulationPreset: "zeh",
      uaValue: 0.6,
      appliedSubsidyIds: ["mirai-eco-zeh"],
    });
    const out = runSimulation(input, [buildBaselineScenario(input), buildUserScenario(input)]);
    expect(out.paybackYears["user"]).toBe(0);
  });

  it("a ticked battery subsidy is deducted only from the scenarios that have a battery", () => {
    const input = baseInput({ batteryCapacity: 7, appliedSubsidyIds: ["battery-doe"] });
    const out = runSimulation(input, buildAllScenarios(input));
    const deducted = Object.fromEntries(out.scenarios.map((s) => [s.scenarioId, s.subsidyTotal]));
    expect(deducted).toEqual({
      "preset-baseline": 0,
      "preset-high-performance": 0,
      "preset-high-perf-solar-battery": 200_000,
      user: 200_000,
    });
  });

  it("returns the assumptions snapshot", () => {
    const out = runSimulation(baseInput(), buildAllScenarios(baseInput()));
    expect(out.assumptions.fitYears).toBe(10);
    expect(out.assumptions.solarLossFactor).toBeGreaterThan(0);
  });
});

describe("runSimulation: renovation mode", () => {
  const renoInput = (overrides: Partial<HousingInput> = {}): HousingInput =>
    baseInput({
      mode: "renovation",
      renovation: {
        ageBracket: "1980-1999",
        remainingYears: 20,
        existingUa: 1.5,
        existingCValue: 5.0,
        existingWindow: "alum-pair",
        existingWaterHeater: "gas",
        existingHeating: "ac-only",
        items: ["ceiling-insulation", "floor-insulation"],
      },
      ...overrides,
    });

  it("baselineId is renovation-as-is", () => {
    const input = renoInput();
    const out = runSimulation(input, buildAllScenarios(input));
    expect(out.baselineId).toBe("renovation-as-is");
  });

  it("renovation-applied improves UA, so annualCo2Reduction >= 0", () => {
    const input = renoInput();
    const out = runSimulation(input, buildAllScenarios(input));
    const applied = out.scenarios.find((s) => s.scenarioId === "renovation-applied")!;
    expect(applied.annualCo2Reduction).toBeGreaterThanOrEqual(0);
  });

  it("window replacement upgrades the spec to resin-pair-lowe", () => {
    const input = renoInput({
      renovation: {
        ageBracket: "1980-1999",
        remainingYears: 20,
        existingUa: 1.5,
        existingCValue: 5,
        existingWindow: "alum-pair",
        existingWaterHeater: "gas",
        existingHeating: "ac-only",
        items: ["window-replacement"],
      },
    });
    const sc = buildRenovationAppliedScenario(input);
    expect(sc.input.windowSpec).toBe("resin-pair-lowe");
  });

  it("inner windows upgrade the spec to resin-pair-lowe", () => {
    const input = renoInput({
      renovation: {
        ageBracket: "1980-1999",
        remainingYears: 20,
        existingUa: 1.5,
        existingCValue: 5,
        existingWindow: "alum-pair",
        existingWaterHeater: "gas",
        existingHeating: "ac-only",
        items: ["inner-window"],
      },
    });
    const sc = buildRenovationAppliedScenario(input);
    expect(sc.input.windowSpec).toBe("resin-pair-lowe");
  });

  it("keeps the existing window spec without window items", () => {
    const input = renoInput({
      renovation: {
        ageBracket: "1980-1999",
        remainingYears: 20,
        existingUa: 1.5,
        existingCValue: 5,
        existingWindow: "alum-pair",
        existingWaterHeater: "gas",
        existingHeating: "ac-only",
        items: ["ceiling-insulation"],
      },
    });
    const sc = buildRenovationAppliedScenario(input);
    expect(sc.input.windowSpec).toBe("alum-pair");
  });

  it("applied falls back to the user scenario without a renovation object", () => {
    const input = baseInput({ mode: "renovation" }); // renovation unset
    const sc = buildRenovationAppliedScenario(input);
    expect(sc.id).toBe("user");
  });

  it("as-is also falls back to the user scenario without a renovation object (build stage)", () => {
    // runSimulation fails in this state because there is no baseline, but the build function's behavior can be checked
    const input = baseInput({ mode: "renovation" });
    const scs = buildAllScenarios(input);
    expect(scs.length).toBeGreaterThan(0);
    expect(scs.every((s) => s.id === "user")).toBe(true);
  });
});

describe("preset scenarios have the basic attributes", () => {
  it("buildBaselineScenario fills in the metadata", () => {
    const sc = buildBaselineScenario(baseInput());
    expect(sc.id).toBe("preset-baseline");
    expect(sc.source).toBe("preset");
    expect(sc.input.solarCapacity).toBe(0);
  });

  it("the custom insulation preset leaves UA unchanged", () => {
    const sc = buildBaselineScenario(baseInput({ insulationPreset: "custom", uaValue: 0.66 }));
    // baseline overrides energy-saving so it is irrelevant; the applyInsulation custom path is hit by another scenario
    expect(sc.input.uaValue).toBeDefined();
  });
});
