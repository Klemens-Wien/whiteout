"""Distance from the outer walls of mapped buildings to the race loops, in metres. Lists everything closer than 9 m."""
import json, math
import numpy as np
from tracks import ROOT, load

for stadium in load()[1].values():
    buildings = json.load(open(f'{ROOT}/public/assets/venues/{stadium.site}.json'))['buildings']
    close = []
    for name, line in (('loop', stadium.loop), ('stadium loop', stadium.short)):
        track = stadium.finish + np.outer(line[:, 0], stadium.along) + np.outer(line[:, 1] - 40, stadium.right)
        for e, n, length, depth, bearing, _ in buildings:
            a, q = math.radians(bearing), track - (e, n)
            u, v = np.abs(q @ (math.sin(a), math.cos(a))) - length / 2, np.abs(q @ (math.cos(a), -math.sin(a))) - depth / 2
            wall = np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0)
            if wall.min() < 9:
                x, z, _ = line[wall.argmin()]
                close.append((name, round(float(wall.min()), 1), (float(x), float(z)), (length, depth)))
    print(stadium.venue, close or 'clear')
