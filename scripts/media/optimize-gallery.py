#!/usr/bin/env python3
"""Convert a complete gallery capture to optimized PNGs and its README manifest."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image

root = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("src", nargs="?", type=Path, default=root / "tools/gallery-src")
parser.add_argument("out", nargs="?", type=Path, default=root / "docs/gallery")
args = parser.parse_args()
manifest = json.loads((args.src / "manifest.json").read_text())
tiles = json.loads((root / "docs/gallery/tiles.json").read_text())
if [t["id"] for t in manifest["tiles"]] != [t["id"] for t in tiles]:
    parser.error("Capture is incomplete or does not match tiles.json")

args.out.mkdir(parents=True, exist_ok=True)
with TemporaryDirectory(dir=args.out) as temp:
    stage = Path(temp)
    for tile in manifest["tiles"]:
        for lang in ("en", "zh"):
            variant = tile["variants"][lang]
            name = f"gallery-{tile['id']}.{lang}.png"
            source = args.src / name
            if variant.get("file") != name or source.stat().st_size != variant["bytes"]:
                parser.error(f"Missing or stale capture for {name}")
            with Image.open(source) as image:
                if image.size != (960, 600):
                    parser.error(f"Expected a 960×600 capture for {name}")
                small = image.convert("RGB").resize((480, 300), Image.Resampling.LANCZOS)
            small.quantize(colors=128, method=Image.Quantize.MEDIANCUT,
                           dither=Image.Dither.FLOYDSTEINBERG).save(stage / name, optimize=True)
            variant.update(file=f"docs/gallery/{name}", width=480, height=300,
                           bytes=(stage / name).stat().st_size)
    manifest["outputSize"] = [480, 300]
    for image in stage.glob("*.png"):
        image.replace(args.out / image.name)
    index = stage / "manifest.json"
    index.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    index.replace(args.out / index.name)
