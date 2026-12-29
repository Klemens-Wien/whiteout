"""Packs the pictures of tools/scenes/take.mjs for the menus: <name>_l.webp (1600 x 900, behind the page) and <name>.webp
(480 x 270, for tiles; of a venue only the part around the hill). Scenes go to public/assets/scenes, venues to public/assets/places."""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'wip/scenes'
TARGETS = {'shots': ROOT / 'public/assets/scenes', 'places': ROOT / 'public/assets/places'}
LARGE, LARGE_QUALITY = (1600, 900), 74
SMALL, SMALL_QUALITY = (480, 270), 74
TILE_CROP = {'shots': (0, 0, 1, 1), 'places': (.17, .26, .83, .92)}

for group, target in TARGETS.items():
    target.mkdir(parents=True, exist_ok=True)
    for path in sorted((SOURCE / group).glob('*.png')):
        picture = Image.open(path).convert('RGB')
        part = picture.crop([round(edge * side) for edge, side in zip(TILE_CROP[group], picture.size * 2)])
        for source, size, quality, suffix in ((picture, LARGE, LARGE_QUALITY, '_l'), (part, SMALL, SMALL_QUALITY, '')):
            out = target / f'{path.stem}{suffix}.webp'
            source.resize(size, Image.Resampling.LANCZOS).save(out, quality=quality, method=6)
            print(path.stem + suffix, out.stat().st_size)
