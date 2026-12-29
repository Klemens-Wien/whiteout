"""Packs the pictures of tools/places.mjs into public/assets/places/<venue>.webp, 480 x 270, about 20 kB each. The large
picture of the page "Spielen" (kulm_wide.png) becomes a strip of 1600 x 720."""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE, TARGET = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'wip/places', ROOT / 'public/assets/places'
SIZE, QUALITY = (480, 270), 72
STRIP, STRIP_QUALITY = (0, 60, 1600, 780), 66

TARGET.mkdir(parents=True, exist_ok=True)
for path in sorted(SOURCE.glob('*.png')):
    out = TARGET / f'{path.stem}.webp'
    picture = Image.open(path).convert('RGB')
    if path.stem.endswith('_wide'):
        picture.crop(STRIP).save(out, quality=STRIP_QUALITY, method=6)
    else:
        picture.resize(SIZE, Image.Resampling.LANCZOS).save(out, quality=QUALITY, method=6)
    print(path.stem, out.stat().st_size)
