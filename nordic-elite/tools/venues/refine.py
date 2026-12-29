"""Last step for the race loops: hand-drawn stadium passages, wider hairpins, heights from the terrain. Rewrites src/data/sites.ts.
   python3 tools/venues/refine.py [--dry] [venue ...]"""
import json, re, sys
import numpy as np
from drawn import SECTIONS
from tracks import SITES_TS, load

SPACING, TIGHTEST, STEEPEST, LENGTH = 3., 1 / 7.3, .185, 2500
OTHER_LENGTH = {'kulm': 1250}
# venue -> passages: (last mapped point before, points drawn by hand, first mapped point after); x along the finish straight, z to its right
PASSAGES = {
    'lakeplacid': [((144.5, 17), [(155, 6), (163, -7), (168, -22), (170, -38), (169, -54), (166, -70), (160, -85), (152, -99), (144, -114)], (135.1, -137.3))],
    'ruka': [((149.3, 299.5), [(165, 308), (176, 321), (183, 340), (187, 360), (188, 380), (186, 400), (184, 420), (183, 440), (181, 460), (180, 480), (178, 500), (178, 520), (179, 540), (183, 560), (189, 580), (197, 600),
              (206, 620), (213, 640), (221, 658), (233, 679), (246, 699), (260, 719), (274, 738), (294, 760), (315, 781), (333, 797), (352, 812), (368, 822), (381, 823), (387, 813), (382, 801), (366, 786), (345, 770), (323, 754), (300, 739), (283, 721), (268, 701),
              (255, 682), (242, 661), (231, 640), (219, 619), (208, 601), (202, 580), (199, 560), (198, 540), (197, 520), (196, 500), (198, 480), (201, 460), (202, 440), (203, 420), (205, 400), (208, 380), (209, 360), (206, 340),
              (199, 322), (190, 300), (178, 275), (167, 252)], (154, 229))],
    'granasen': [((60, 40), [(96, 39.5), (111, 33), (116, 23), (111, 14), (98, 9), (50, 8), (-5, 8), (-20, 4), (-25, -6), (-20, -16), (-6, -21), (60, -21), (110, -19), (152, -10), (190, 14), (222, 42)], (255, 62))],
    'ramsau': [((98.9, -34.3), [(86, -16), (66, -9), (30, -8), (-20, -8), (-55, -7), (-73, 0), (-81, 15), (-74, 31), (-57, 39)], (-35, 40))],
    'fiemme': [((133.2, -29.8), [(133, -5), (133, 25), (130, 48), (122, 65), (108, 77), (88, 84), (62, 87), (20, 88), (-40, 88), (-100, 88), (-115, 95), (-119, 108), (-110, 119), (-92, 122), (-60, 121), (-41, 125), (-35, 137), (-41, 149)], (-59, 166.3))],
}


# the same for the 750 m stadium loops
SHORT_PASSAGES = {
    'granasen': [((149.7, -46.1), [(141, -53), (131, -60), (120, -64), (109, -64), (99, -59), (90, -50), (79, -40), (65, -35), (51, -38), (40, -47), (28, -56), (12, -64), (-8, -71), (-30, -77), (-52, -80), (-70, -79),
                                   (-85, -72), (-93, -60), (-97, -47), (-105, -36), (-117, -28), (-127, -19)], (-136.1, -7.8))],
}


def spline(points, per_span=12):
    a, b, c, d = np.roll(points, 1, 0), points, np.roll(points, -1, 0), np.roll(points, -2, 0)
    t = (np.arange(per_span) / per_span)[None, :, None]
    a, b, c, d = (v[:, None] for v in (a, b, c, d))
    return (.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)).reshape(-1, points.shape[1])


def even(points, spacing):
    ring = np.r_[points, points[:1]]
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(ring[:, :2], axis=0).T))]
    want = np.arange(round(along[-1] / spacing)) * along[-1] / round(along[-1] / spacing)
    return np.stack([np.interp(want, along, ring[:, k]) for k in range(points.shape[1])], 1)


def bends(p):
    a, c = np.roll(p, 2, 0), np.roll(p, -2, 0)
    ab, bc, ac = p - a, c - p, c - a
    area = np.abs(ab[:, 0] * ac[:, 1] - ab[:, 1] * ac[:, 0])
    return 2 * area / np.maximum(1e-6, np.hypot(*ab.T) * np.hypot(*bc.T) * np.hypot(*ac.T))


def widen(p):
    for step in range(6000):
        tight = bends(p) > TIGHTEST
        tight |= np.roll(tight, 1) | np.roll(tight, -1)
        tight[0] = False
        if not tight.any():
            break
        p = np.where(tight[:, None], p * .5 + (np.roll(p, 1, 0) + np.roll(p, -1, 0)) * .25, p)
        if step % 8 == 7:
            p = even(p, SPACING)
    return p


def splice(loop, passage):
    before, drawn, after = passage
    near = lambda q: int(np.hypot(*(loop[:, :2] - q).T).argmin())
    i, j = near(before), near(after)
    assert i < j, (i, j)
    return np.r_[loop[:i + 1], np.array([(x, z, np.nan) for x, z in drawn]), loop[j:]]


def smooth_ring(values, passes):
    for _ in range(passes):
        values = (np.roll(values, 1) + 2 * values + np.roll(values, -1)) / 4
    return values


def heights(stadium, p):
    """Terrain under the hand-drawn part, level stadium floor, mapped heights elsewhere."""
    drawn = np.isnan(p[:, 2])
    h = np.where(drawn, smooth_ring(stadium.ground(p[:, 0], p[:, 1]), 60), p[:, 2])
    floor = np.clip((95 - np.abs(p[:, 0])) / 45, 0, 1) * np.clip((20 - np.abs(p[:, 1] - 40)) / 10, 0, 1)
    floor = floor * floor * (3 - 2 * floor) * drawn
    h = h * (1 - floor)
    seam = smooth_ring(np.convolve(np.r_[drawn, drawn, drawn].astype(float), np.ones(25) / 25, 'same')[len(p):2 * len(p)], 4) > .02
    return np.where(seam, smooth_ring(h, 40), h)


def refine(stadium, loop, passages):
    for passage in passages:
        loop = splice(loop, passage)
    known = np.isfinite(loop[:, 2])
    dense = spline(np.c_[loop[:, :2], np.where(known, loop[:, 2], 0)])
    marks = np.repeat(~(known & np.roll(known, -1)), 12)
    dense[marks, 2] = np.nan
    p = even(np.where(np.isnan(dense), 1e6, dense), SPACING)
    p[p[:, 2] > 5e3, 2] = np.nan
    h = heights(stadium, p)
    p[:, 2] = h - h[0]
    p = level_crossings(flatten(even(widen(p), SPACING * 2)))
    p[0] = (0, 40, 0)
    return p


def flatten(p):
    """Takes the edge off pitches that widening a hairpin on a slope made too steep."""
    step = np.hypot(*(np.roll(p, -1, 0) - p)[:, :2].T)
    for _ in range(4000):
        steep = np.abs(np.roll(p[:, 2], -1) - p[:, 2]) / step > STEEPEST
        steep |= np.roll(steep, 1) | np.roll(steep, 2) | np.roll(steep, -1)
        if not steep.any():
            break
        p[:, 2] = np.where(steep, smooth_ring(p[:, 2], 1), p[:, 2])
    return p


def level_crossings(p):
    """Where the loop crosses itself both tracks must lie at the same height."""
    count, spacing = len(p), SPACING * 2
    gap = np.hypot(p[:, None, 0] - p[None, :, 0], p[:, None, 1] - p[None, :, 1])
    apart = np.abs(np.arange(count)[:, None] - np.arange(count)[None])
    pairs = np.argwhere((gap < 9) & (np.minimum(apart, count - apart) * spacing > 60))
    for _ in range(60 if len(pairs) else 0):
        level = p[:, 2].copy()
        for i, j in pairs:
            level[i] = level[j] = (p[i, 2] + p[j, 2]) / 2
        near = np.zeros(count, bool)
        for i in pairs[:, 0]:
            near[np.arange(i - 8, i + 9) % count] = True
        p[:, 2] = np.where(near, smooth_ring(level, 1), level)
    return p


def sections(h):
    """Names the climbs and descents of at least 6 m: [share of the loop, name]."""
    count, turns, rising = len(h), [0], True
    for k in range(count):
        ahead = h[k] - h[turns[-1]] if rising else h[turns[-1]] - h[k]
        if ahead > 0:
            turns[-1] = k
        elif ahead < -6:
            turns.append(k)
            rising = not rising
    ends = [0] + [k for k in turns if k > 0] + [count - 1]
    gains = [h[b] - h[a] for a, b in zip(ends, ends[1:])]
    named, climbs, descents = [[0, 'Stadion']], 0, 0
    for start, gain in zip(ends, gains):
        at = round(max(start / count, .035), 3)
        if abs(gain) < 6 or at > .92:
            continue
        climbs, descents = climbs + (gain > 0), descents + (gain < 0)
        named.append([at, f'Abfahrt {descents}' if gain < 0 else 'Hauptanstieg' if gain == max(gains) else f'Anstieg {climbs}'])
    return named + [[.93, 'Zieleinlauf']]


def report(stadium, p):
    raw = np.hypot(*(np.roll(p, -1, 0) - p)[:, :2].T).sum()
    grade = np.diff(np.r_[p[:, 2], p[:1, 2]]) / (raw / len(p))
    misfit = np.abs(stadium.ground(p[:, 0], p[:, 1]) - p[:, 2])
    print(f'{stadium.venue:12} length {raw:5.0f}  tightest radius {1 / bends(even(p, 3)).max():5.1f} m  climb {np.maximum(0, grade).sum() * raw / len(p):4.0f}  grade {grade.min():.3f} .. {grade.max():.3f}  off the ground max {misfit.max():.1f} m')
    return raw


def replace_track(text, venue, key, p):
    rows = ', '.join('[' + ','.join('%g' % (round(float(v), d) + 0.) for v, d in zip(row, (1, 1, 2))) + ']' for row in p)
    return re.sub(rf"(\n  {venue}: \{{\n    jump: .*?{key}: )\[\[.*?\]\]", lambda m: m.group(1) + '[' + rows + ']', text, count=1, flags=re.S)


def main():
    text, venues = load()
    only = [a for a in sys.argv[1:] if not a.startswith('--')]
    for venue, stadium in venues.items():
        if only and venue not in only:
            continue
        p = refine(stadium, stadium.loop, PASSAGES.get(venue, []))
        assert abs(report(stadium, p) / OTHER_LENGTH.get(venue, LENGTH) - 1) < .03, venue
        text = replace_track(text, venue, 'loop', p)
        if venue in SHORT_PASSAGES:
            short = refine(stadium, stadium.short, SHORT_PASSAGES[venue])
            assert abs(report(stadium, short) / 750 - 1) < .04, venue
            text = replace_track(text, venue, 'short', short)
        text = re.sub(rf"(\n  {venue}: \{{\n    jump: .*?sections: )\[\[.*?\]\]", lambda m: m.group(1) + json.dumps(SECTIONS.get(venue) or sections(p[:, 2]), ensure_ascii=False), text, count=1, flags=re.S)
    if '--dry' not in sys.argv:
        open(SITES_TS, 'w', encoding='utf8').write(text)


if __name__ == '__main__':
    main()
