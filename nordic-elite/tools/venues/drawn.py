"""Race loops drawn by hand on satellite pictures, for places where no map shows the race course. Points are metres east and north of the
site centre in the direction of travel, the first one is the finish line."""
import math
import numpy as np
from scipy.ndimage import gaussian_filter1d

# Kulm: Sentinel-2 scenes of 8, 10 and 13 March 2026 show what is left of the artificial snow of the race on 27 February: the out-run, a thin
# link along the edge of the forest, loops in the clearing to the west and on the foot of the slope. Start and finish lay in the out-run.
KULM_LINE = (-29.8, 77.9, 157.3)
KULM_EXIT = [(-22.1, 59.4), (-14.4, 41.0), (-9.2, 24), (-11, 8), (-22, -5), (-40, -17), (-60, -31), (-80, -45), (-100, -56), (-120, -67)]
KULM_HOME = [(-139, -49), (-120, -41), (-101, -32), (-83, -22), (-67, -12), (-53, -2), (-44, 11), (-42, 27), (-47, 44), (-54.7, 62), (-62.4, 80.5), (-70, 99), (-78, 118),
             (-84.5, 134), (-86, 148), (-78.5, 157.5), (-66.7, 155.6), (-57.2, 143.4), (-49.1, 124), (-39.5, 100.5)]
KULM_LOOP = [*KULM_EXIT, (-139, -81), (-157, -94), (-176, -103), (-194, -113), (-208, -128), (-221, -145), (-236, -160), (-254, -167), (-273, -164), (-290, -154), (-301, -139),
             (-304, -122), (-314, -114), (-324, -124), (-336, -138), (-352, -142), (-367, -132), (-373, -113), (-369, -91), (-356, -73), (-337, -63), (-316, -62), (-298, -69),
             (-285, -82), (-270, -93), (-254, -87), (-246, -71), (-233, -57), (-216, -50), (-198, -50), (-178, -55), (-158, -56), *KULM_HOME]
KULM_SHORT = [*KULM_EXIT[:-1], (-119, -68), (-137, -79), (-156, -88), (-176, -92), (-194, -89), (-204, -76), (-198, -60), (-180, -53), (-159, -52), *KULM_HOME]
SECTIONS = {'kulm': [[0, 'Auslauf'], [.085, 'Waldrand'], [.18, 'Hauptanstieg'], [.293, 'Abfahrt'], [.376, 'Westschleife'], [.51, 'Waldwiese'], [.68, 'Rückweg'], [.79, 'Gegengerade'], [.93, 'Zieleinlauf']]}
# venue -> finish line (e, n, bearing), loop, its length, stadium loop, its length
DRAWN = {'kulm': (KULM_LINE, KULM_LOOP, 1250., KULM_SHORT, 750.)}


def spline(points, per_span=16):
    a, b, c, d = np.roll(points, 1, 0), points, np.roll(points, -1, 0), np.roll(points, -2, 0)
    t = (np.arange(per_span) / per_span)[None, :, None]
    a, b, c, d = (v[:, None] for v in (a, b, c, d))
    return (.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)).reshape(-1, points.shape[1])


def even(q, step):
    ring = np.r_[q, q[:1]]
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(ring, axis=0).T))]
    want = np.arange(round(along[-1] / step)) * along[-1] / round(along[-1] / step)
    return np.c_[np.interp(want, along, ring[:, 0]), np.interp(want, along, ring[:, 1])], along[-1]


def fit(line, points, length):
    """Stretches the part behind the junction where both loops part until the loop has its length. The shared part stays where it is."""
    q, shared = np.array([line[:2], *points], float), {tuple(p) for p in [line[:2], *KULM_EXIT[:-1], *KULM_HOME]}
    own, low, high = np.array([tuple(p) not in shared for p in q]), .8, 1.25
    pivot = np.array(KULM_EXIT[-2], float)
    for _ in range(40):
        size = (low + high) / 2
        p = np.where(own[:, None], pivot + (q - pivot) * size, q)
        low, high = (size, high) if even(spline(p), 5)[1] < length else (low, size)
    print(f'  own part stretched by {size:.3f}')
    return p


def trace(site, line, points, length):
    """Evenly spaced loop with heights above the finish line. The out-run is level, the rest lies on the ground."""
    finish, bearing = np.array(line[:2]), math.radians(line[2])
    along, right = np.array([math.sin(bearing), math.cos(bearing)]), np.array([math.cos(bearing), -math.sin(bearing)])
    q, real = even(spline(fit(line, points, length)), 5)
    x, z = (q - finish) @ along, np.abs((q - finish) @ right)
    level = np.clip((100 - np.abs(x)) / 20, 0, 1) * np.clip((48 - z) / 16, 0, 1)
    level = level * level * (3 - 2 * level)
    h = gaussian_filter1d(site.h(q[:, 0], q[:, 1]), 3.2, mode='wrap')
    base = float((h * (level > .9)).sum() / (level > .9).sum())
    h = gaussian_filter1d((h - base) * (1 - level), 1.5, mode='wrap')
    return dict(F=finish, brg=line[2], base=base, q=q, H=h - h[0], L=real, u=along)
