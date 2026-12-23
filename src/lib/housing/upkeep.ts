// Upkeep of solar panels and batteries during the years of residence: inspections, the power conditioner and the
// battery itself. Only these two are counted because only they differ between the compared specs; every spec
// needs a water heater and air conditioners replaced sooner or later.

import type { HousingInput } from "./types";
import {
  BATTERY_COST_PER_KWH,
  BATTERY_EVERY_YEARS,
  POWER_CONDITIONER_COST_PER_KW,
  POWER_CONDITIONER_EVERY_YEARS,
  SOLAR_INSPECTION_COST,
  SOLAR_INSPECTION_EVERY_YEARS,
} from "./data/equipment";

export interface UpkeepItem {
  id: "solar-inspection" | "power-conditioner" | "battery";
  everyYears: number;
  /** yen each time */
  cost: number;
}

/** What has to be paid for again and again with this spec. Empty when upkeep is not counted. */
export function upkeepItems(input: HousingInput): UpkeepItem[] {
  if (!input.includeUpkeep) return [];
  const items: UpkeepItem[] = [];
  if (input.solarCapacity > 0) {
    items.push(
      { id: "solar-inspection", everyYears: SOLAR_INSPECTION_EVERY_YEARS, cost: SOLAR_INSPECTION_COST },
      {
        id: "power-conditioner",
        everyYears: POWER_CONDITIONER_EVERY_YEARS,
        cost: input.solarCapacity * POWER_CONDITIONER_COST_PER_KW,
      }
    );
  }
  if (input.batteryCapacity > 0) {
    items.push({
      id: "battery",
      everyYears: BATTERY_EVERY_YEARS,
      cost: input.batteryCapacity * BATTERY_COST_PER_KWH,
    });
  }
  return items;
}

/** Cost that falls in a year (0-based). After 15 years of use an item is paid for in the 16th year (year 15). */
export function upkeepCostInYear(items: UpkeepItem[], year: number): number {
  if (year === 0) return 0;
  return items.reduce((sum, item) => sum + (year % item.everyYears === 0 ? item.cost : 0), 0);
}
