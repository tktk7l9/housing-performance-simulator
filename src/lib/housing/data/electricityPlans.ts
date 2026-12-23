// Representative electricity/gas rates and feed-in prices.
// Source: average range of published rates from major power companies (2025-2026).

import type { ElectricityRiseScenario } from "../types";

/** Flat rate (simplified), yen/kWh */
export const DEFAULT_ELECTRICITY_PRICE = 32;
/** Gas, yen/m³ (city gas basis) */
export const DEFAULT_GAS_PRICE = 200;
// FIT feed-in prices for homes (under 10kW), FY2026 and FY2027: 24 yen for the first 4 years, then 8.3 yen up
// to year 10 (the "initial investment support scheme" that replaced the flat 15 yen from October 2025).
// Source: METI procurement price committee opinion, 2026-02-05
// https://www.meti.go.jp/shingikai/santeii/pdf/20260205_1.pdf
/** Feed-in price for years 1-4, yen/kWh */
export const DEFAULT_SELL_PRICE_FIT_EARLY = 24;
/** Feed-in price from year 5 to the end of the FIT period, yen/kWh */
export const DEFAULT_SELL_PRICE_FIT = 8.3;
/** Post-FIT (卒FIT) feed-in price, yen/kWh */
export const DEFAULT_SELL_PRICE_POST_FIT = 8;
/** FIT period, years */
export const FIT_YEARS = 10;
/** Years at the start of the FIT period with the higher price */
export const FIT_EARLY_YEARS = 4;

/** Electricity price rise scenario -> annual rate % */
export const ELECTRICITY_RISE_RATES: Record<ElectricityRiseScenario, number> = {
  flat: 0,
  moderate: 2,
  steep: 5,
};

/** Gas -> primary energy heat (kWh equivalent) — 1m³ ≈ 11 kWh (city gas 13A) */
export const GAS_KWH_PER_M3 = 11;
