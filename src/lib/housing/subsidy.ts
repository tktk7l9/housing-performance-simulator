// Automatic subsidy matching + applied total
//
// The MVP only handles representative nationwide subsidies. Address -> per-prefecture matching is a Phase D extension.

import type { HousingInput, SubsidyMaster } from "./types";
import { SUBSIDIES } from "./data/subsidies";

const INSULATION_RANK: Record<string, number> = {
  "energy-saving": 0,
  zeh: 1,
  "heat20-g1": 2,
  "heat20-g2": 3,
  "heat20-g3": 4,
  custom: 0,
};

export function matchSubsidies(input: HousingInput): SubsidyMaster[] {
  const inputRank = INSULATION_RANK[input.insulationPreset] ?? 0;
  return SUBSIDIES.filter((s) => {
    if (s.requiredInsulation) {
      const need = INSULATION_RANK[s.requiredInsulation];
      if (inputRank < need) return false;
    }
    if (s.requiresSolar && input.solarCapacity <= 0) return false;
    if (s.modes && !s.modes.includes(input.mode)) return false;
    return true;
  });
}

/** The amount for the input's region (colder regions may get more) */
export function subsidyAmount(s: SubsidyMaster, input: Pick<HousingInput, "region">): number {
  if (s.coldRegionAmount && input.region <= s.coldRegionAmount.upToRegion) return s.coldRegionAmount.amount;
  return s.amount;
}

/**
 * Applied total. Within an exclusiveGroup only the largest applied subsidy counts, so a saved
 * simulation that ticked several of them (before the groups existed) is not double-counted.
 */
export function totalSubsidyAmount(input: HousingInput, ids: string[]): number {
  const byGroup = new Map<string, number>();
  let total = 0;
  for (const s of matchSubsidies(input)) {
    if (!ids.includes(s.id)) continue;
    const amount = subsidyAmount(s, input);
    if (!s.exclusiveGroup) {
      total += amount;
      continue;
    }
    byGroup.set(s.exclusiveGroup, Math.max(byGroup.get(s.exclusiveGroup) ?? 0, amount));
  }
  for (const amount of byGroup.values()) total += amount;
  return total;
}

/** Tick or untick a subsidy; ticking one unticks the others of its exclusiveGroup */
export function toggleSubsidyId(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  const group = SUBSIDIES.find((s) => s.id === id)?.exclusiveGroup;
  const kept = group
    ? ids.filter((x) => SUBSIDIES.find((s) => s.id === x)?.exclusiveGroup !== group)
    : ids;
  return [...kept, id];
}
