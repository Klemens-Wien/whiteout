"""Reads and writes the race loops in src/data/sites.ts and samples the height maps of the ski stadiums."""
import json, math, os, re
import numpy as np
from PIL import Image

ROOT = os.environ.get('NE_ROOT', os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')))
SITES_TS = f'{ROOT}/src/data/sites.ts'


class Stadium:
    """Frame of one ski stadium: x along the finishing straight, z to its right, finish line at (0, 40)."""

    def __init__(self, venue, text):
        block = re.search(rf"\n  {venue}: \{{\n    jump: .*?\n  \}},", text, re.S).group(0)
        self.venue = venue
        self.site = re.search(r"race: \{ site: '(\w+)'", block).group(1)
        e, n, bearing, self.altitude = (float(v) for v in re.search(r"line: \{ e: ([-\d.]+), n: ([-\d.]+), bearing: ([-\d.]+) \}, altitude: ([-\d.]+)", block).groups())
        self.finish = np.array([e, n])
        a = math.radians(bearing)
        self.along, self.right = np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])
        self.loop = np.array(json.loads(re.search(r"loop: (\[\[.*?\]\])", block).group(1)))
        self.short = np.array(json.loads(re.search(r"short: (\[\[.*?\]\])", block).group(1)))
        size, low, step = re.search(rf"\n  {self.site}: \{{.*?near: \{{ n: \d+, size: (\d+), lo: ([-\d.]+), step: ([\d.]+)", text).groups()
        rgb = np.asarray(Image.open(f'{ROOT}/public/assets/venues/{self.site}_a.png').convert('RGB')).astype(float)
        self.grid, self.size = float(low) + (rgb[..., 0] * 256 + rgb[..., 1]) * float(step), float(size)

    def ground(self, x, z):
        """Terrain height above the stadium floor."""
        place = self.finish + np.outer(np.ravel(x), self.along) + np.outer(np.ravel(z) - 40, self.right)
        n = len(self.grid)
        col, row = (place[:, 0] / self.size + .5) * (n - 1), (.5 - place[:, 1] / self.size) * (n - 1)
        c, r = np.clip(col.astype(int), 0, n - 2), np.clip(row.astype(int), 0, n - 2)
        fc, fr, g = col - c, row - r, self.grid
        top, bottom = g[r, c] * (1 - fc) + g[r, c + 1] * fc, g[r + 1, c] * (1 - fc) + g[r + 1, c + 1] * fc
        return (top * (1 - fr) + bottom * fr - self.altitude).reshape(np.shape(x))


def load():
    text = open(SITES_TS, encoding='utf8').read()
    return text, {v: Stadium(v, text) for v in re.findall(r"\n  (\w+): \{\n    jump:", text)}
