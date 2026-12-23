#!/usr/bin/env python3
"""Builds the two Japanese font files the PDF export embeds.

The PDF standard fonts (Helvetica ...) have no Japanese glyphs, so the export needs its own font. All text in
the PDF comes from this repository (labels, region names, scenario names), so a subset with the characters of
those files is enough: about 40 KB per weight instead of 5 MB. pdf-font.test.ts fails when the PDF gains a
character that is not in the subset; run this script again then.

  python3 -m pip install fonttools
  python3 scripts/build-pdf-font.py
"""

import io
import json
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

# Noto Sans JP 2.004 (SIL Open Font License 1.1), pinned to a commit of google/fonts.
SOURCE = (
    "https://raw.githubusercontent.com/google/fonts/"
    "fac60545cc0de9d4eff6eb5b1ab88bcdfc9ecc69/ofl/notosansjp/NotoSansJP%5Bwght%5D.ttf"
)
SRC = Path(__file__).resolve().parent.parent / "src"
OUT = SRC / "components" / "simulator" / "results" / "fonts"
TEXT_SOURCES = [
    SRC / "components" / "simulator" / "results" / "ResultPdfDocument.tsx",
    SRC / "lib" / "housing" / "data" / "regions.ts",
    SRC / "lib" / "housing" / "presets.ts",
]
WEIGHTS = {"regular": 400, "bold": 700}


def characters() -> str:
    text = "".join(path.read_text(encoding="utf-8") for path in TEXT_SOURCES)
    ascii_printable = {chr(c) for c in range(0x20, 0x7F)}
    return "".join(sorted(ascii_printable | {c for c in text if ord(c) > 0x7F}))


def main() -> None:
    chars = characters()
    with urllib.request.urlopen(SOURCE) as res:
        source = res.read()
    OUT.mkdir(parents=True, exist_ok=True)
    for name, weight in WEIGHTS.items():
        font = instantiateVariableFont(TTFont(io.BytesIO(source)), {"wght": weight})
        options = subset.Options()
        options.layout_features = []  # the PDF renderer applies none of them
        options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]  # keeps the copyright and licence entries
        options.flavor = "woff"
        subsetter = subset.Subsetter(options)
        subsetter.populate(text=chars)
        subsetter.subset(font)
        missing = sorted(set(chars) - {chr(c) for c in font.getBestCmap()})
        if missing:
            raise SystemExit(f"Noto Sans JP has no glyph for: {missing}")
        font.flavor = "woff"
        path = OUT / f"noto-sans-jp-{name}.woff"
        font.save(path)
        print(f"{path.name}: {path.stat().st_size} bytes, {len(chars)} characters")
    listing = OUT / "characters.json"
    listing.write_text(json.dumps(chars, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
