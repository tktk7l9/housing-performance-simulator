// Representative unit prices per renovation part
//
// Source: based on the 住宅省エネキャンペーン (housing energy-saving campaign), mid range of the renovation industry (2025-2026).
// No manufacturer names; only representative values per construction type.

import type { RenovationItemId, WindowSpecId } from "../types";
import { WINDOW_SPECS } from "./windows";

export interface RenovationItemData {
  id: RenovationItemId;
  label: string;
  /** Unit (yen/unit) */
  unit: "perFloorAreaM2" | "perOpening" | "lumpSum";
  unitLabel: string;
  unitCost: number;
  /** UA improvement contribution (reduction in W/m²·K, standard contribution for region 6). Windows: uaReductionOf() */
  uaReduction?: number;
  /** C value improvement contribution (reduction in cm²/m²) */
  cReduction: number;
  description: string;
}

export const RENOVATION_ITEMS: Record<RenovationItemId, RenovationItemData> = {
  "external-insulation": {
    id: "external-insulation",
    label: "外張り断熱（外壁）",
    unit: "perFloorAreaM2",
    unitLabel: "円/㎡（延床）",
    unitCost: 22000,
    uaReduction: 0.20,
    cReduction: 1.0,
    description: "既存外壁の上から断熱材を施工。性能改善が大きい。",
  },
  "internal-insulation": {
    id: "internal-insulation",
    label: "内張り断熱（外壁内側）",
    unit: "perFloorAreaM2",
    unitLabel: "円/㎡（延床）",
    unitCost: 12000,
    uaReduction: 0.10,
    cReduction: 0.5,
    description: "既存壁の内側に断熱材を増し張り。施工は容易だが室内が狭くなる。",
  },
  "ceiling-insulation": {
    id: "ceiling-insulation",
    label: "天井（小屋裏）断熱",
    unit: "perFloorAreaM2",
    unitLabel: "円/㎡（延床）",
    unitCost: 4500,
    uaReduction: 0.06,
    cReduction: 0.0,
    description: "小屋裏に断熱材を吹込み or 敷込み。比較的安価で効果的。",
  },
  "floor-insulation": {
    id: "floor-insulation",
    label: "床下断熱",
    unit: "perFloorAreaM2",
    unitLabel: "円/㎡（延床）",
    unitCost: 5500,
    uaReduction: 0.05,
    cReduction: 0.0,
    description: "床下から断熱材を充填。冬場の足元寒さに直接効く。",
  },
  "inner-window": {
    id: "inner-window",
    label: "内窓（二重サッシ）",
    unit: "perOpening",
    unitLabel: "円/箇所",
    unitCost: 80000,
    cReduction: 0.5,
    description: "既存窓の内側に追加。窓1箇所ごとに計上。",
  },
  "window-replacement": {
    id: "window-replacement",
    label: "窓交換（樹脂サッシ Low-E）",
    unit: "perOpening",
    unitLabel: "円/箇所",
    unitCost: 200000,
    cReduction: 1.0,
    description: "既存サッシごと交換。性能は内窓より高いが費用大。",
  },
  "airtight-improvement": {
    id: "airtight-improvement",
    label: "気密改修（隙間処理）",
    unit: "lumpSum",
    unitLabel: "一式",
    unitCost: 350000,
    uaReduction: 0.0,
    cReduction: 1.5,
    description: "気流止め・隙間テープ等。気密性能の向上に直接効く。",
  },
};

/**
 * Windows as a share of the building envelope: 27.85 of 262.46 m² in the standard detached house of the national
 * simplified method: https://www.kenken.go.jp/becc/documents/house/3-2_221107_v10.pdf
 */
const WINDOW_SHARE_OF_ENVELOPE = 27.85 / 262.46;
/**
 * Thermal resistance (m²·K/W) that an inner window with double glazing adds. It reproduces the table of the Japan
 * Sash Manufacturers Association (6.51 → 2.26, 4.65 → 1.99, 4.07 → 1.87): https://reform-mado.jp/column/window-uw-value/
 */
const INNER_WINDOW_RESISTANCE = 0.289;

/** U value of the windows after the selected work. A new sash is fitted first, then the inner window behind it */
export function windowUValueAfter(items: readonly RenovationItemId[], existing: WindowSpecId): number {
  let u = WINDOW_SPECS[existing].uValue;
  if (items.includes("window-replacement")) u = Math.min(u, WINDOW_SPECS["resin-pair-lowe"].uValue);
  if (items.includes("inner-window")) u = 1 / (1 / u + INNER_WINDOW_RESISTANCE);
  return u;
}

/** How much the selected items lower the UA value of a house with these windows */
export function uaReductionOf(items: readonly RenovationItemId[], existing: WindowSpecId): number {
  const windows = (WINDOW_SPECS[existing].uValue - windowUValueAfter(items, existing)) * WINDOW_SHARE_OF_ENVELOPE;
  return items.reduce((sum, id) => sum + (RENOVATION_ITEMS[id].uaReduction ?? 0), windows);
}

/**
 * Assumed number of window locations (estimated from total floor area).
 * About 8 locations per 35 ㎡ ≈ one floor.
 */
export function estimateOpenings(floorAreaM2: number): number {
  return Math.max(6, Math.round((floorAreaM2 / 120) * 14));
}
