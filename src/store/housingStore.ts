import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  HousingInput,
  Prefecture,
  SavedSimulation,
  SimulationMode,
  SimulationOutput,
} from "@/lib/housing/types";
import { runSimulation } from "@/lib/housing/calculator";
import { buildAllScenarios, defaultRenovationInput } from "@/lib/housing/presets";
import { INSULATION_PRESETS } from "@/lib/housing/data/insulationPresets";
import {
  DEFAULT_ELECTRICITY_PRICE,
  DEFAULT_GAS_PRICE,
  DEFAULT_SELL_PRICE_FIT,
  DEFAULT_SELL_PRICE_FIT_EARLY,
  DEFAULT_SELL_PRICE_POST_FIT,
} from "@/lib/housing/data/electricityPlans";
import { lookupRegion } from "@/lib/housing/data/regionLookup";
import { CURRENT_SCHEMA_VERSION, migrateInput } from "@/lib/housing/schema";

export const STEP_IDS_NEW_BUILD = [
  "building",
  "performance",
  "equipment",
  "economy",
  "scenario",
  "results",
] as const;

export const STEP_IDS_RENOVATION = [
  "building",
  "renovation",
  "economy",
  "scenario",
  "results",
] as const;

export type StepId =
  | (typeof STEP_IDS_NEW_BUILD)[number]
  | (typeof STEP_IDS_RENOVATION)[number];

export function getStepIds(mode: SimulationMode): readonly StepId[] {
  return mode === "renovation" ? STEP_IDS_RENOVATION : STEP_IDS_NEW_BUILD;
}

/** Maximum number of saved simulations; saving beyond this drops the oldest. */
export const SAVED_LIMIT = 20;

interface HousingStore {
  currentStep: number;
  visitedSteps: Set<number>;
  input: HousingInput;
  selectedScenarioIds: string[];
  result: SimulationOutput | null;
  isCalculating: boolean;
  /** The last calculate() threw; the results step shows a retry instead of spinning forever. */
  calculateFailed: boolean;
  savedSimulations: SavedSimulation[];

  setStep: (step: number) => void;
  visit: (step: number) => void;
  updateInput: (patch: Partial<HousingInput>) => void;
  setMode: (mode: SimulationMode) => void;
  setAddress: (prefecture: Prefecture | undefined, city?: string) => void;
  setSelectedScenarioIds: (ids: string[]) => void;
  toggleScenario: (id: string) => void;
  calculate: () => void;
  reset: () => void;
  hydrateFromInput: (input: HousingInput) => void;

  saveCurrent: (name: string) => SavedSimulation;
  loadSaved: (id: string) => void;
  /** Removes an entry and returns it with its position so the caller can offer undo. */
  deleteSaved: (id: string) => { entry: SavedSimulation; index: number } | undefined;
  /** Puts a deleted entry back at its former position (undo). */
  restoreSaved: (entry: SavedSimulation, index: number) => void;
}

export const DEFAULT_INPUT: HousingInput = {
  mode: "new-build",

  floorArea: 120,
  region: 6,
  household: 4,
  presence: "evening-only",
  livingYears: 30,

  insulationPreset: "energy-saving",
  uaValue: INSULATION_PRESETS["energy-saving"].uaByRegion[6],
  cValue: INSULATION_PRESETS["energy-saving"].cValue,
  windowSpec: "alum-resin-pair-lowe",

  solarCapacity: 5,
  solarOrientation: "south",
  solarTilt: 30,
  batteryCapacity: 0,
  waterHeater: "eco-cute",
  heating: "ac-only",
  hems: false,

  electricityPriceBuy: DEFAULT_ELECTRICITY_PRICE,
  gasPrice: DEFAULT_GAS_PRICE,
  sellPriceFitEarly: DEFAULT_SELL_PRICE_FIT_EARLY,
  sellPriceFit: DEFAULT_SELL_PRICE_FIT,
  sellPricePostFit: DEFAULT_SELL_PRICE_POST_FIT,
  electricityRise: "moderate",
  includeUpkeep: true,
  appliedSubsidyIds: [],
};

const DEFAULT_SELECTED_SCENARIOS_NEW_BUILD = [
  "preset-baseline",
  "preset-high-performance",
  "preset-high-perf-solar-battery",
  "user",
];

const DEFAULT_SELECTED_SCENARIOS_RENOVATION = [
  "renovation-as-is",
  "renovation-applied",
];

export function defaultSelectedScenarios(mode: SimulationMode): string[] {
  return mode === "renovation"
    ? [...DEFAULT_SELECTED_SCENARIOS_RENOVATION]
    : [...DEFAULT_SELECTED_SCENARIOS_NEW_BUILD];
}

/** A renovation starts from the equipment the house has; it changes only when the user picks another kind. */
function startingEquipment(mode: SimulationMode, input: HousingInput): Pick<HousingInput, "waterHeater" | "heating"> {
  if (mode === "new-build") return { waterHeater: DEFAULT_INPUT.waterHeater, heating: DEFAULT_INPUT.heating };
  const { existingWaterHeater, existingHeating } = input.renovation ?? defaultRenovationInput(input);
  return { waterHeater: existingWaterHeater, heating: existingHeating };
}

export const useHousingStore = create<HousingStore>()(
  persist(
    (set, get) => ({
      currentStep: 0,
      visitedSteps: new Set([0]),
      input: DEFAULT_INPUT,
      selectedScenarioIds: DEFAULT_SELECTED_SCENARIOS_NEW_BUILD,
      result: null,
      isCalculating: false,
      calculateFailed: false,
      savedSimulations: [],

      setStep: (step) =>
        set((s) => {
          const visited = new Set(s.visitedSteps);
          visited.add(step);
          return { currentStep: step, visitedSteps: visited };
        }),
      visit: (step) =>
        set((s) => {
          const visited = new Set(s.visitedSteps);
          visited.add(step);
          return { visitedSteps: visited };
        }),

      // Any input change invalidates the result so the results step never shows stale numbers
      // (SHIG 35: data binding). ResultsStep recalculates whenever result is null.
      updateInput: (patch) => set((s) => ({ input: { ...s.input, ...patch }, result: null })),

      setMode: (mode) =>
        set((s) => ({
          input: { ...s.input, mode, ...startingEquipment(mode, s.input) },
          currentStep: 0,
          visitedSteps: new Set([0]),
          selectedScenarioIds: defaultSelectedScenarios(mode),
          result: null,
        })),

      setAddress: (prefecture, city) =>
        set((s) => {
          if (!prefecture) {
            return {
              input: { ...s.input, addressPrefecture: undefined, addressCity: undefined },
              result: null,
            };
          }
          const { region } = lookupRegion(prefecture, city);
          // Insulation presets hold UA per region, so reset it when the region changes
          const preset = s.input.insulationPreset;
          const ua =
            preset !== "custom"
              ? INSULATION_PRESETS[preset].uaByRegion[region]
              : s.input.uaValue;
          return {
            input: {
              ...s.input,
              addressPrefecture: prefecture,
              addressCity: city,
              region,
              uaValue: ua,
            },
            result: null,
          };
        }),

      setSelectedScenarioIds: (ids) => set({ selectedScenarioIds: ids, result: null }),
      toggleScenario: (id) =>
        set((s) => ({
          selectedScenarioIds: s.selectedScenarioIds.includes(id)
            ? s.selectedScenarioIds.filter((x) => x !== id)
            : [...s.selectedScenarioIds, id],
          result: null,
        })),

      calculate: () => {
        set({ isCalculating: true, calculateFailed: false });
        try {
          const { selectedScenarioIds } = get();
          let { input } = get();
          // Renovation mode needs the existing-performance block; seed it when the step
          // was skipped (sidebar jump, share link) so the results step never errors out.
          if (input.mode === "renovation" && !input.renovation) {
            input = { ...input, renovation: defaultRenovationInput(input) };
            set({ input });
          }
          const all = buildAllScenarios(input);
          const selected = all.filter((s) => selectedScenarioIds.includes(s.id));
          const scenarios = selected.length > 0 ? selected : all;
          const result = runSimulation(input, scenarios);
          set({ result, isCalculating: false });
        } catch (e) {
          console.error("calculate failed", e);
          set({ isCalculating: false, calculateFailed: true });
        }
      },

      reset: () =>
        set({
          currentStep: 0,
          visitedSteps: new Set([0]),
          input: DEFAULT_INPUT,
          selectedScenarioIds: DEFAULT_SELECTED_SCENARIOS_NEW_BUILD,
          result: null,
        }),

      hydrateFromInput: (input) => {
        const safe = migrateInput(input);
        set({
          input: safe,
          currentStep: getStepIds(safe.mode).length - 1,
          visitedSteps: new Set(getStepIds(safe.mode).map((_, i) => i)),
          selectedScenarioIds: defaultSelectedScenarios(safe.mode),
          result: null,
        });
      },

      saveCurrent: (name) => {
        const { input, result, savedSimulations } = get();
        const userScenario = result?.scenarios.find((s) => s.scenarioId === "user");
        const summary = userScenario
          ? {
              cumulativeTotal: userScenario.cumulativeTotal,
              initialCostNet: userScenario.initialCostNet,
              livingYears: input.livingYears,
            }
          : undefined;
        const entry: SavedSimulation = {
          id: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: name.trim() || `名称未設定 ${new Date().toLocaleString("ja-JP")}`,
          savedAt: new Date().toISOString(),
          schemaVersion: CURRENT_SCHEMA_VERSION,
          input,
          summary,
        };
        const next = [entry, ...savedSimulations].slice(0, SAVED_LIMIT);
        set({ savedSimulations: next });
        return entry;
      },

      loadSaved: (id) => {
        const sim = get().savedSimulations.find((s) => s.id === id);
        if (!sim) return;
        const safe = migrateInput(sim.input);
        set({
          input: safe,
          selectedScenarioIds: defaultSelectedScenarios(safe.mode),
          currentStep: getStepIds(safe.mode).length - 1,
          visitedSteps: new Set(getStepIds(safe.mode).map((_, i) => i)),
          result: null,
        });
      },

      deleteSaved: (id) => {
        const list = get().savedSimulations;
        const index = list.findIndex((x) => x.id === id);
        if (index < 0) return undefined;
        const entry = list[index];
        set({ savedSimulations: list.filter((x) => x.id !== id) });
        return { entry, index };
      },

      restoreSaved: (entry, index) =>
        set((s) => {
          if (s.savedSimulations.some((x) => x.id === entry.id)) return {};
          const next = [...s.savedSimulations];
          next.splice(Math.min(index, next.length), 0, entry);
          return { savedSimulations: next.slice(0, SAVED_LIMIT) };
        }),
    }),
    {
      name: "housing-performance-simulator",
      version: 3,
      migrate: (persisted, fromVersion) => {
        if (!persisted || typeof persisted !== "object") return persisted;
        const p = persisted as { input?: Partial<HousingInput> };
        if (fromVersion < 3 && p.input) {
          p.input = migrateInput(p.input);
        }
        return persisted;
      },
      partialize: (state) => ({
        input: state.input,
        currentStep: state.currentStep,
        selectedScenarioIds: state.selectedScenarioIds,
        savedSimulations: state.savedSimulations,
      }),
    }
  )
);

/** Export the old name for backward compatibility */
export const STEP_IDS = STEP_IDS_NEW_BUILD;
