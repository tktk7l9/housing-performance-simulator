// Japanese font for the PDF export. The PDF standard fonts have no Japanese glyphs: text set in Helvetica
// comes out as unrelated Latin letters. The files are a subset built by scripts/build-pdf-font.py.

import { Font } from "@react-pdf/renderer";

export const PDF_FONT_FAMILY = "Noto Sans JP";

Font.register({
  family: PDF_FONT_FAMILY,
  fonts: [
    { src: new URL("./fonts/noto-sans-jp-regular.woff", import.meta.url).href, fontWeight: 400 },
    { src: new URL("./fonts/noto-sans-jp-bold.woff", import.meta.url).href, fontWeight: 700 },
  ],
});

/**
 * Lets a line break after any Japanese character. The renderer only breaks at spaces, so a Japanese sentence
 * would run off the page. The empty parts keep it from adding a hyphen at the break.
 */
export function breakJapanese(word: string): string[] {
  if (!/[^\x20-\x7e]/.test(word)) return [word];
  return Array.from(word).flatMap((char) => [char, ""]);
}

Font.registerHyphenationCallback(breakJapanese);
