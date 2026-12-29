"""Hair as bundles of strands that lie on the skull, and the hairline shared by the hair and the painted scalp."""
import numpy as np

A_ = [0, .35, .70, .95, 1.12, 1.25, 1.38, 1.48, 1.62, 1.82, 1.98, 2.25, 2.7, np.pi]
E_ = [.70, .71, .75, .62, .28, -.10, -.16, .10, .17, .08, -.22, -.58, -.70, -.72]
def hairline(a): return np.interp(np.abs(a), A_, E_)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / max(np.linalg.norm(v), 1e-9)
KNOT = np.array([0, .34, -.94])

def flow(style, d, rng_dir):
    """Direction the hair grows at the unit vector d on the skull (x left, y up, z front)."""
    x, y, z = d; crown = unit(np.array([.12, .86, -.55])); away = d - crown
    if style == 'crop': v = away * 1.2 + [0, -.25, .55 * sm(.3, .9, y)]
    elif style == 'part': v = np.array([-1.0, .12, -.15]) if x < .34 else np.array([.8, -.5, -.1]); v = v * sm(.35, .8, y) + (away + [0, -.9, -.35]) * (1 - sm(.35, .8, y))
    elif style == 'back': v = np.array([.15 * np.sign(x), .1, -1.0]) if y > .35 else np.array([0, -.55, -.8])
    elif style == 'curl': v = rng_dir * 1.1 + away * .4 + [0, -.35, .1]
    elif style == 'fringe': v = away + [.35, -.25, .9 * sm(.35, .8, y)]
    else: v = KNOT - d
    return unit(v - d * np.dot(v, d))

# length on top, length at the sides, height above the skull, disorder, number of bundles
STYLES = {'crop': (.044, .028, .009, .003, 560), 'part': (.086, .034, .015, .004, 520), 'back': (.092, .046, .017, .003, 500), 'curl': (.046, .034, .020, .011, 520), 'fringe': (.070, .042, .015, .005, 540), 'tail': (.125, .125, .007, .002, 400), 'braid': (.125, .125, .007, .002, 400), 'bun': (.125, .125, .007, .002, 400)}

def ribbon(path, width, normal, u0):
    """Tapered strip along a path. uv = position across (whole numbers separate the bundles) and along."""
    n = len(path); p, uv = [], []
    for k in range(n):
        t = k / (n - 1); d = path[min(k + 1, n - 1)] - path[max(k - 1, 0)]; s = np.cross(d, normal[k]); s = s / max(np.linalg.norm(s), 1e-9); w = width * (.75 + .5 * np.sin(np.pi * min(1, t + .25))) * (1 - .45 * sm(.55, 1, t)); p += [path[k] - s * w / 2, path[k] + normal[k] * w * .16, path[k] + s * w / 2]; uv += [[u0, t], [u0 + .47, t], [u0 + .94, t]]
    i = np.array([q for k in range(n - 1) for c in (0, 1) for a, b, e, f in [(k * 3 + c, k * 3 + c + 1, k * 3 + 3 + c, k * 3 + 4 + c)] for q in ((a, b, e), (b, f, e))]); return np.array(p), i, np.array(uv)

def style_mesh(style, C, rad, seed=0):
    """rad(a, e) gives the radius of the skull around C. Returns vertices, triangles and uv."""
    rng = np.random.default_rng(seed); top, side, lift, wild, count = STYLES[style]; roots, parts = [], []; coil = rng.normal(size=(40, 3))
    ang = lambda d: (np.arctan2(d[0], d[2]), np.arcsin(np.clip(d[1], -1, 1)))
    place = lambda d, h: C + d * (rad(*ang(d)) + h)
    if style in ('tail', 'braid', 'bun', 'back'):
        for a in np.linspace(-1.3, 1.3, 46): e = hairline(a) - .012 + rng.normal() * .012; roots.append(np.array([np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)]))
    while len(roots) < count:
        d = unit(rng.normal(size=3)); a, e = ang(d)
        if e < hairline(a) + .015: continue
        if len(roots) < count * .8 and roots and np.min(np.linalg.norm(np.array(roots) - d, axis=1)) < 1.86 / count ** .5:
            if rng.random() < .985: continue
        roots.append(d)
    for n, d in enumerate(sorted(roots, key=lambda q: q[1] - abs(q[2]) * .1)):
        a, e = ang(d); long = (side + (top - side) * sm(.35, .75, d[1])) * rng.uniform(.75, 1.15); rows = 4 if long < .036 else 5; h1 = lift * (.35 + .65 * sm(.1, .8, d[1])) * rng.uniform(.6, 1.2); twist = coil[int((a + np.pi) * 5) % 40] * .5 + rng.normal(size=3) * .5; q = d.copy(); path, nor = [], []; own = rng.normal(size=3) * wild * 9
        if style in ('tail', 'braid', 'bun'): long = max(.03, np.arccos(np.clip(d @ KNOT, -1, 1)) * .098)
        for k in range(rows):
            t = k / (rows - 1); bow = .0015 + h1 * np.sin(np.pi * min(1, .12 + t * .8)) ** .8 * (1 - .45 * t); path.append(place(q, bow + rng.normal() * wild * .12)); nor.append(q); f = flow(style, q, unit(twist)) + own * .12; q = unit(q + f * long / (rows - 1) / .098)
            if style not in ('tail', 'braid', 'bun') and ang(q)[1] < hairline(ang(q)[0]) - .10 and d[1] < .5: q = path and nor[-1]
        parts.append(ribbon(np.array(path), rng.uniform(.0095, .0150), np.array(nor), n * 1.0))
    knot = place(unit(KNOT), .010); parts += {'tail': tail, 'braid': braid, 'bun': bun}.get(style, lambda *_: [])(knot, rng)
    P, I, U, o = [], [], [], 0
    for p, i, u in parts: P.append(p); I.append(i + o); U.append(u); o += len(p)
    return np.concatenate(P), np.concatenate(I), np.concatenate(U)

def tail(k, rng):
    out = []
    for n in range(30):
        b = rng.uniform(0, 2 * np.pi); r = rng.uniform(.2, 1) ** .5; long = rng.uniform(.17, .25); path = []
        for t in np.linspace(0, 1, 7): c = k + [0, .012 * np.sin(np.pi * min(1, t * 2.4)) - long * t ** 1.35, -.018 - .045 * np.sin(min(t * 1.9, 1.57)) + .02 * t]; w = (.010 + .017 * np.sin(np.pi * min(1, .1 + t * .7))) * r; path.append(c + [np.cos(b) * w * 1.1, 0, np.sin(b) * w])
        out.append(ribbon(np.array(path), rng.uniform(.010, .015), np.tile([np.cos(b), .1, np.sin(b)], (7, 1)), 500 + n))
    return out
def braid(k, rng):
    out = []
    for s in range(3):
        for n in range(6):
            b = n / 6 * 2 * np.pi; path, nor = [], []
            for t in np.linspace(0, 1, 15): f = t * 13 + s * 2 * np.pi / 3; c = k + [.0125 * np.sin(f) * (1 - .4 * t), -.21 * t ** 1.15 + .004, -.02 - .028 * np.sin(min(t * 2.4, 1.57)) + .007 * np.sin(2 * f)]; o = np.array([np.cos(b), 0, np.sin(b)]); path.append(c + o * .0105 * (1 - .45 * t)); nor.append(o)
            out.append(ribbon(np.array(path), .0105, np.array(nor), 600 + s * 6 + n))
    return out
def bun(k, rng):
    out = []; c0 = k + [0, .012, -.022]
    for n in range(30):
        tilt = rng.normal(size=3) * .35 + [0, .25, -1]; ax = unit(tilt); u = unit(np.cross(ax, [0, 1, .2])); v = np.cross(ax, u); b0 = rng.uniform(0, 6.28); lay = rng.uniform(-.8, .8); path, nor = [], []
        for t in np.linspace(0, 1, 7): b = b0 + t * 2.6; o = unit((u * np.cos(b) + v * np.sin(b)) * np.cos(lay) + ax * np.sin(lay)); path.append(c0 + o * [.036, .036, .031]); nor.append(o)
        out.append(ribbon(np.array(path), rng.uniform(.010, .016), np.array(nor), 700 + n))
    return out
