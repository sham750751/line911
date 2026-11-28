#!/usr/bin/env python3
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

def prepare(source, output):
    base = source / "public/tiles/day"
    inputs = sorted(base.glob("*/*.webp"))
    if not inputs:
        raise SystemExit(f"Нет исходных тайлов: {base}")
    for level in {file.parent.name for file in inputs}:
        (output / level).mkdir(parents=True, exist_ok=True)

    def resize(file):
        level = int(file.parent.name)
        pixels = 384 if level == 5 else 512
        result = output / file.parent.name / file.name
        with Image.open(file) as image:
            image = image.convert("RGB").resize((pixels, pixels), Image.Resampling.LANCZOS)
            image.save(result, format="WEBP", quality=85, method=2)
        return result.stat().st_size

    with ThreadPoolExecutor(max_workers=3) as workers:
        size = sum(workers.map(resize, inputs))
    print(f"{len(inputs)} тайлов, {size / 1024**2:.1f} МиБ")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "app/src/main/assets/tiles")
    args = parser.parse_args()
    prepare(args.source, args.output)
