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
    if (s.requiredBatteryKwh && input.batteryCapacity < s.requiredBatteryKwh) return false;
    if (s.modes && !s.modes.includes(input.mode)) return false;
    return true;
  });
}

/** Today's date in Japan, YYYY-MM-DD */
export function todayInJapan(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Whether applications are over on `today` (YYYY-MM-DD, Japan time); the closing day itself is still open */
export function isApplicationClosed(s: Pick<SubsidyMaster, "applicationsCloseOn">, today: string): boolean {
  return s.applicationsCloseOn !== undefined && s.applicationsCloseOn < today;
}

/** The ticked subsidies the input matches but whose applications are over: deducted, but no longer available */
export function closedAppliedSubsidies(input: HousingInput, today: string): SubsidyMaster[] {
  return matchSubsidies(input).filter(
    (s) => input.appliedSubsidyIds.includes(s.id) && isApplicationClosed(s, today),
  );
}

/** The ticked subsidies the input matches that are only in a budget proposal: deducted, but not certain yet */
export function proposedAppliedSubsidies(input: HousingInput): SubsidyMaster[] {
  return matchSubsidies(input).filter((s) => input.appliedSubsidyIds.includes(s.id) && s.budgetProposal === true);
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
