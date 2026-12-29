// Schema versioning + runtime validation for saved and shared data
//
// Input from shared URLs or localStorage is not trusted. `sanitizeInput`
//   - clamps numbers to safe ranges (DoS protection: e.g. an upper bound on livingYears)
//   - matches enums against allowed sets (default value if not matched)
//   - fills missing fields with default values
// and then returns a `HousingInput`.
//
// Version history:
//   v1 … initial build (new build only)
//   v2 … added mode (new-build|renovation) and renovation input
//   v3 … added sellPriceFitEarly (two-step FIT price) and includeUpkeep. Older data keeps its results: the first
//        years use its single FIT price, and upkeep is not counted

import type {
  AgeBracket,
  ElectricityRiseScenario,
  HeatingId,
  HousingInput,
  InsulationPresetId,
  Prefecture,
  RegionId,
  RenovationInput,
  RenovationItemId,
  SimulationMode,
  SolarOrientation,
  WaterHeaterId,
  WindowSpecId,
} from "./types";

export const CURRENT_SCHEMA_VERSION = 3;

/** Envelope used when saving and sharing */
export interface InputEnvelope {
  schemaVersion: number;
  input: HousingInput;
}

// ── Default values (sanitize fallback) ─────────────────────────────────
//   Importing the store's DEFAULT_INPUT would create a circular dependency, so small fallback values live here.
//   Exact values are overwritten by the caller's form defaults.
const FALLBACK = {
  mode: "new-build" as SimulationMode,
  floorArea: 120,
  region: 6 as RegionId,
  household: 4,
  presence: "evening-only" as const,
  livingYears: 30,
  insulationPreset: "energy-saving" as InsulationPresetId,
  uaValue: 0.87,
  cValue: 5.0,
  windowSpec: "alum-resin-pair-lowe" as WindowSpecId,
  solarCapacity: 0,
  solarOrientation: "south" as SolarOrientation,
  solarTilt: 30,
  batteryCapacity: 0,
  waterHeater: "eco-cute" as WaterHeaterId,
  heating: "ac-only" as HeatingId,
  hems: false,
  electricityPriceBuy: 32,
  gasPrice: 200,
  sellPriceFitEarly: 24,
  sellPriceFit: 8.3,
  sellPricePostFit: 8,
  electricityRise: "moderate" as ElectricityRiseScenario,
};

// ── Allowed enum sets ─────────────────────────────────────────────────
const MODES: SimulationMode[] = ["new-build", "renovation"];
const PRESENCES = ["evening-only", "all-day"] as const;
const INSULATION_PRESETS: InsulationPresetId[] = [
  "energy-saving",
  "zeh",
  "heat20-g1",
  "heat20-g2",
  "heat20-g3",
  "custom",
];
const WINDOW_SPECS: WindowSpecId[] = [
  "alum-single",
  "alum-pair",
  "alum-resin-pair-lowe",
  "resin-pair-lowe",
  "resin-triple-lowe",
];
const WATER_HEATERS: WaterHeaterId[] = ["eco-cute", "gas", "ene-farm"];
const HEATINGS: HeatingId[] = ["ac-only", "floor-heating", "central-air"];
const SOLAR_ORIENTATIONS: SolarOrientation[] = [
  "south",
  "south-east",
  "south-west",
  "east",
  "west",
];
const RISES: ElectricityRiseScenario[] = ["flat", "moderate", "steep"];
const REGION_IDS: RegionId[] = [1, 2, 3, 4, 5, 6, 7, 8];
const AGE_BRACKETS: AgeBracket[] = [
  "before-1980",
  "1980-1999",
  "2000-2009",
  "2010-later",
];
const RENOVATION_ITEM_IDS: RenovationItemId[] = [
  "external-insulation",
  "internal-insulation",
  "ceiling-insulation",
  "floor-insulation",
  "inner-window",
  "window-replacement",
  "airtight-improvement",
];
const PREFECTURE_LIST: Prefecture[] = [
  "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
  "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
  "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県",
  "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県",
  "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県",
  "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県",
  "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県",
];

// ── Primitive sanitizers ─────────────────────────────────────────
function num(v: unknown, def: number, min: number, max: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

function int(v: unknown, def: number, min: number, max: number): number {
  const n = num(v, def, min, max);
  return Math.round(n);
}

function bool(v: unknown, def: boolean): boolean {
  return typeof v === "boolean" ? v : def;
}

function pickEnum<T extends string | number>(v: unknown, allowed: readonly T[], def: T): T {
  return (allowed as readonly unknown[]).includes(v as T) ? (v as T) : def;
}

function trimStr(v: unknown, max = 200): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  if (t.length === 0) return undefined;
  return t.length > max ? t.slice(0, max) : t;
}

// ── renovation sanitize ────────────────────────────────────────
function sanitizeRenovation(raw: unknown): RenovationInput | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const itemsRaw = Array.isArray(r.items) ? r.items : [];
  const items = itemsRaw
    .filter((x): x is RenovationItemId => RENOVATION_ITEM_IDS.includes(x as RenovationItemId))
    .slice(0, RENOVATION_ITEM_IDS.length); // Truncate at the maximum count
  return {
    ageBracket: pickEnum(r.ageBracket, AGE_BRACKETS, "1980-1999"),
    remainingYears: int(r.remainingYears, 20, 1, 60),
    existingUa: num(r.existingUa, 1.2, 0.1, 5.0),
    existingCValue: num(r.existingCValue, 5.0, 0.1, 15.0),
    existingWindow: pickEnum(r.existingWindow, WINDOW_SPECS, "alum-pair"),
    existingWaterHeater: pickEnum(r.existingWaterHeater, WATER_HEATERS, "gas"),
    existingHeating: pickEnum(r.existingHeating, HEATINGS, "ac-only"),
    items: Array.from(new Set(items)),
  };
}

// ── HousingInput sanitize ──────────────────────────────────────
export function sanitizeInput(raw: unknown): HousingInput {
  const r =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const subsidyIdsRaw = Array.isArray(r.appliedSubsidyIds) ? r.appliedSubsidyIds : [];
  const appliedSubsidyIds = subsidyIdsRaw
    .map((s) => trimStr(s, 64))
    .filter((s): s is string => !!s)
    .slice(0, 32);

  const result: HousingInput = {
    mode: pickEnum(r.mode, MODES, FALLBACK.mode),
    floorArea: num(r.floorArea, FALLBACK.floorArea, 30, 500),
    region: pickEnum(r.region, REGION_IDS, FALLBACK.region),
    household: int(r.household, FALLBACK.household, 1, 10),
    presence: pickEnum(r.presence, PRESENCES, FALLBACK.presence),
    livingYears: int(r.livingYears, FALLBACK.livingYears, 1, 60),

    addressPrefecture: pickEnumOrUndef(r.addressPrefecture, PREFECTURE_LIST),
    addressCity: trimStr(r.addressCity, 64),

    insulationPreset: pickEnum(r.insulationPreset, INSULATION_PRESETS, FALLBACK.insulationPreset),
    uaValue: num(r.uaValue, FALLBACK.uaValue, 0.1, 5.0),
    cValue: num(r.cValue, FALLBACK.cValue, 0.1, 15.0),
    windowSpec: pickEnum(r.windowSpec, WINDOW_SPECS, FALLBACK.windowSpec),

    solarCapacity: num(r.solarCapacity, FALLBACK.solarCapacity, 0, 50),
    solarOrientation: pickEnum(r.solarOrientation, SOLAR_ORIENTATIONS, FALLBACK.solarOrientation),
    solarTilt: num(r.solarTilt, FALLBACK.solarTilt, 0, 90),
    batteryCapacity: num(r.batteryCapacity, FALLBACK.batteryCapacity, 0, 50),
    waterHeater: pickEnum(r.waterHeater, WATER_HEATERS, FALLBACK.waterHeater),
    heating: pickEnum(r.heating, HEATINGS, FALLBACK.heating),
    hems: bool(r.hems, FALLBACK.hems),

    electricityPriceBuy: num(r.electricityPriceBuy, FALLBACK.electricityPriceBuy, 5, 200),
    gasPrice: num(r.gasPrice, FALLBACK.gasPrice, 50, 1000),
    sellPriceFitEarly: num(r.sellPriceFitEarly ?? r.sellPriceFit, FALLBACK.sellPriceFitEarly, 0, 100),
    sellPriceFit: num(r.sellPriceFit, FALLBACK.sellPriceFit, 0, 100),
    sellPricePostFit: num(r.sellPricePostFit, FALLBACK.sellPricePostFit, 0, 100),
    electricityRise: pickEnum(r.electricityRise, RISES, FALLBACK.electricityRise),
    includeUpkeep: bool(r.includeUpkeep, false),
    appliedSubsidyIds,

    renovation: sanitizeRenovation(r.renovation),
  };
  return result;
}

function pickEnumOrUndef<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  return (allowed as readonly unknown[]).includes(v as T) ? (v as T) : undefined;
}

/**
 * Migrate input from an older version to the current schema.
 * Runtime validation is handled by sanitizeInput.
 */
export function migrateInput(raw: Partial<HousingInput> & { schemaVersion?: number }): HousingInput {
  return sanitizeInput(raw);
}

/** Create an envelope (for saving and sharing) */
export function makeEnvelope(input: HousingInput): InputEnvelope {
  return { schemaVersion: CURRENT_SCHEMA_VERSION, input };
}

/**
 * Extract a HousingInput from an envelope (or a bare HousingInput).
 * Untrusted input (shared URL, localStorage) always goes through here.
 */
export function unwrapEnvelope(value: unknown): HousingInput | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if ("schemaVersion" in v && "input" in v && v.input && typeof v.input === "object") {
    return sanitizeInput(v.input);
  }
  // Bare data (no schemaVersion -> treated as v1)
  return sanitizeInput(v);
}
