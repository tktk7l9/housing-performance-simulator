// Equipment efficiency values and representative initial costs.
// No manufacturer names; handled by equipment category + efficiency value.

import type { HeatingId, WaterHeaterId } from "../types";

export interface WaterHeaterData {
  id: WaterHeaterId;
  name: string;
  /** Heat per unit of energy used: COP of a heat pump, thermal efficiency for gas (the back-up boiler of a fuel cell) */
  efficiency: number;
  /** Energy type */
  energy: "electricity" | "gas" | "hybrid";
  /** Representative initial cost, yen */
  initialCost: number;
}

/**
 * Household fuel cell: 100 units of gas become 40 of electricity and 57 of hot water (rated values, lower heating
 * value, city gas): https://news.panasonic.com/jp/press/data/2019/02/jn190222-1/jn190222-1.html
 */
export const FUEL_CELL_ELECTRIC_EFFICIENCY = 0.4;
export const FUEL_CELL_HEAT_EFFICIENCY = 0.57;
/**
 * Share of the hot water the fuel cell covers; a gas boiler heats the rest. A simulation of households in Japan
 * found 98% for two people, 86% for four and 80% for six or more: https://eneken.ieej.or.jp/data/4392.pdf
 */
export const FUEL_CELL_HOT_WATER_SHARE = 0.85;

export const WATER_HEATERS: Record<WaterHeaterId, WaterHeaterData> = {
  "eco-cute": {
    id: "eco-cute",
    name: "エコキュート（ヒートポンプ給湯）",
    efficiency: 3.5,
    energy: "electricity",
    initialCost: 600_000,
  },
  gas: {
    id: "gas",
    name: "ガス給湯（高効率）",
    efficiency: 0.95,
    energy: "gas",
    initialCost: 350_000,
  },
  "ene-farm": {
    id: "ene-farm",
    name: "エネファーム（ガス + 発電）",
    efficiency: 0.95,
    energy: "hybrid",
    initialCost: 1_400_000,
  },
};

export interface HeatingData {
  id: HeatingId;
  name: string;
  /** Heating COP */
  copHeating: number;
  /** Cooling COP */
  copCooling: number;
  /** Representative initial cost, yen (for multiple rooms) */
  initialCost: number;
}

export const HEATING_OPTIONS: Record<HeatingId, HeatingData> = {
  "ac-only": {
    id: "ac-only",
    name: "壁掛けエアコン（複数台）",
    copHeating: 4.5,
    copCooling: 5.5,
    initialCost: 600_000,
  },
  "floor-heating": {
    id: "floor-heating",
    name: "床暖房 + エアコン",
    copHeating: 4.0,
    copCooling: 5.0,
    initialCost: 1_400_000,
  },
  "central-air": {
    id: "central-air",
    name: "全館空調",
    copHeating: 3.8,
    copCooling: 4.2,
    initialCost: 2_200_000,
  },
};

/**
 * Solar, yen/kW including mounts, power conditioner and installation: average of new-build systems installed in
 * 2025 (METI procurement price committee opinion, 2026-02-05,
 * https://www.meti.go.jp/shingikai/santeii/pdf/20260205_1.pdf)
 */
export const SOLAR_COST_PER_KW = 289_000;
/** Battery, yen/kWh */
export const BATTERY_COST_PER_KWH = 180_000;
/** HEMS full set, yen */
export const HEMS_COST = 200_000;

/** Other appliances, assumed kWh/person/year */
export const OTHER_KWH_PER_PERSON_YEAR = 1200;

// Upkeep of solar and batteries over the years (src/lib/housing/upkeep.ts). The two solar figures come from the
// same METI opinion: an inspection every 3-5 years at about 38,000 yen, and one power conditioner replacement in
// 20 years at about 384,000 yen for a 5kW system.
export const SOLAR_INSPECTION_COST = 38_000;
export const SOLAR_INSPECTION_EVERY_YEARS = 4;
export const POWER_CONDITIONER_COST_PER_KW = 384_000 / 5;
export const POWER_CONDITIONER_EVERY_YEARS = 15;
/** Batteries are assumed to be replaced at today's price; typical warranties run 10-15 years. */
export const BATTERY_EVERY_YEARS = 15;
