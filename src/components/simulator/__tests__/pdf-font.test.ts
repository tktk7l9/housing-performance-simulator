// @vitest-environment node
/**
 * Renders the real PDF: a document set in a font without Japanese glyphs still "succeeds", so only the
 * embedded font and the characters it covers show whether the file can be read.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Children, isValidElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { runSimulation } from "@/lib/housing/calculator";
import { buildAllScenarios, defaultRenovationInput } from "@/lib/housing/presets";
import type { HousingInput, RegionId } from "@/lib/housing/types";
import { DEFAULT_INPUT } from "@/store/housingStore";
import { breakJapanese } from "../results/pdfFont";
import { ResultPdfDocument } from "../results/ResultPdfDocument";
import characters from "../results/fonts/characters.json";

function outputFor(input: HousingInput) {
  return runSimulation(input, buildAllScenarios(input));
}

/** All text inside an element tree made only of host-like PDF components. */
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  let text = "";
  Children.forEach(node, (child) => {
    if (typeof child === "string" || typeof child === "number") text += String(child);
    else if (isValidElement<{ children?: ReactNode }>(child)) text += textOf(child.props.children);
  });
  return text;
}

describe("PDF font", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("has a glyph for every character the PDF can show", () => {
    const covered = new Set(characters);
    const inputs = ([1, 2, 3, 4, 5, 6, 7, 8] as RegionId[]).flatMap((region) => {
      const newBuild: HousingInput = { ...DEFAULT_INPUT, region, solarCapacity: 5, batteryCapacity: 7 };
      const renovation = { ...defaultRenovationInput(newBuild), items: ["inner-window" as const] };
      return [newBuild, { ...newBuild, mode: "renovation" as const, renovation }];
    });
    for (const input of inputs) {
      const text = textOf(ResultPdfDocument({ output: outputFor(input) }));
      expect(text).toContain("シナリオ比較");
      expect(Array.from(text).filter((c) => !covered.has(c))).toEqual([]);
    }
  });

  it("embeds the Japanese font and none of the PDF standard fonts", async () => {
    // Here the bundled files have file: URLs, which Node's fetch does not read.
    vi.stubGlobal("fetch", async (url: string) => new Response(await readFile(fileURLToPath(url))));
    const pdf = await renderToBuffer(ResultPdfDocument({ output: outputFor(DEFAULT_INPUT) }));
    const fonts = Array.from(pdf.toString("latin1").matchAll(/\/BaseFont \/([^\s/]+)/g), (m) => m[1]);
    expect(fonts.length).toBeGreaterThan(0);
    expect(fonts.filter((name) => !/NotoSansJP/.test(name))).toEqual([]);
    // The four new-build scenarios, the assumptions and the caveats fit on one A4 page.
    expect(pdf.toString("latin1").match(/\/Type \/Page\b/g)).toHaveLength(1);
  });

  it("allows a line break after each Japanese character and leaves other words whole", () => {
    expect(breakJapanese("住宅")).toEqual(["住", "", "宅", ""]);
    expect(breakJapanese("CO2")).toEqual(["CO2"]);
  });
});
