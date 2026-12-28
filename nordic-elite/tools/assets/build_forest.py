"""Trees, bushes and grass of the venues: one card atlas, near models and baked impostors.
Usage: build_forest.py <public/assets> <work dir> cards | cells <i,j,...> | pack | models | rocks
Shade attribute of the models: x = light that reaches the vertex, y = 0 for the plant, 1..255 = snow that needs this much of a snowy winter."""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import Glb

OUT, WORK, STEP = sys.argv[1:4]
CARD = 512
CELL = (256, 512)
SPRUCE, SPRUCE2, PINE, SNOW, TWIG, MIX = range(6)
uv_card = lambda c, u, v: ((c % 3 + .012 + .976 * u) / 3, (c // 3 + .012 + .976 * (1 - v)) / 2)

# ------------------------------------------------------------------ cards, seen from above, root at the bottom
class Paint:
    def __init__(self, seed):
        self.S = 3; self.n = CARD * 3; self.r = np.random.default_rng(seed); self.im = Image.new('RGBA', (self.n, self.n), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)
    def line(self, a, b, col, w, shade=1.0): self.d.line([*a, *b], fill=tuple(int(np.clip(c * shade, 0, 255)) for c in col) + (255,), width=max(1, int(w * self.S)))
    def done(self):
        a = np.asarray(self.im.resize((CARD, CARD), Image.LANCZOS)) / 255.; al = a[..., 3]; rgb = a[..., :3] / np.maximum(al, .02)[..., None]
        k = distance_transform_edt(al < .3, return_distances=False, return_indices=True); return np.dstack([rgb[k[0], k[1]], al])

def needles(p, a, b, ln, dens, shade, col=(44, 66, 46), tip=(74, 96, 66), wood=(66, 50, 39), spread=(.45, 1.1)):
    r = p.r; L = math.hypot(b[0] - a[0], b[1] - a[1]); an = math.atan2(b[1] - a[1], b[0] - a[0])
    for i in range(int(L * dens / p.S)):
        q = i / max(1, L * dens / p.S); x, y = a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q; aa = an + (1 if i % 2 else -1) * r.uniform(*spread); l = ln * r.uniform(.7, 1.1) * (1 - .3 * q); t = r.random() ** 2 * (.4 + .6 * q)
        c = [col[k] + (tip[k] - col[k]) * t for k in range(3)]; p.line((x, y), (x + math.cos(aa) * l, y + math.sin(aa) * l), c, 1.3, shade * r.uniform(.62, 1.2))
    p.line(a, b, wood, 2.0)

def spruce_card(seed, full):
    p = Paint(seed); r, n, S = p.r, p.n, p.S; cx, by, ty = n / 2, n * .985, n * .03; needles(p, (cx, by), (cx, ty), 14 * S, 1.6, 1); m = 17
    for i in range(m):
        q = .06 + .88 * i / m; y = by + (ty - by) * q; ln = n * .47 * math.sin(min(1, (1 - q) * 1.2 + .06) * math.pi * .5) * r.uniform(.72, 1.06)
        for sg in (-1, 1):
            if r.random() > full: continue
            a = -math.pi / 2 + sg * r.uniform(.68, .98); e = (cx + math.cos(a) * ln, y + math.sin(a) * ln); needles(p, (cx, y), e, 12 * S, 1.5, r.uniform(.75, 1.15)); k = int(ln / (30 * S))
            for j in range(k):
                t = .22 + .72 * j / max(1, k); s = (cx + (e[0] - cx) * t, y + (e[1] - y) * t); b = a + (1 if j % 2 else -1) * r.uniform(.45, .7); l2 = ln * .3 * (1 - t * .5); needles(p, s, (s[0] + math.cos(b) * l2, s[1] + math.sin(b) * l2), 9.5 * S, 1.4, r.uniform(.75, 1.15))
    return p.done()

def pine_card(seed):
    """Long needles in brushes at the ends of the twigs."""
    p = Paint(seed); r, n, S = p.r, p.n, p.S; root = (n / 2, n * .97)
    for i in range(15):
        a = -math.pi / 2 + (i - 7) * .155 + r.uniform(-.07, .07); L = n * (.86 - .055 * abs(i - 7)) * r.uniform(.72, 1); e = (root[0] + math.cos(a) * L * .62, root[1] + math.sin(a) * L); p.line(root, e, (104, 74, 52), 2.6)
        for t in (.42, .62, .8, 1.0):
            c = (root[0] + (e[0] - root[0]) * t + r.uniform(-9, 9) * S, root[1] + (e[1] - root[1]) * t); b = a + r.uniform(-.7, .7) * (t < 1); g = (c[0] + math.cos(b) * 46 * S, c[1] + math.sin(b) * 46 * S); needles(p, c, g, 27 * S, 2.3, r.uniform(.75, 1.15), (52, 74, 58), (92, 112, 82), (104, 74, 52), (.25, .95))
    return p.done()

def twig_card(seed):
    p = Paint(seed); r, n, S = p.r, p.n, p.S
    def go(a, an, L, w, d):
        k = 6; pts = [a]
        for i in range(k): an += r.normal() * .09; pts.append((pts[-1][0] + math.cos(an) * L / k, pts[-1][1] + math.sin(an) * L / k))
        for i in range(k): p.line(pts[i], pts[i + 1], (92, 74, 64), w * (1 - .5 * i / k), r.uniform(.8, 1.15))
        if d < 3:
            m = [15, 7, 4][d]
            for j in range(m): q = .14 + .84 * j / m; i = min(k - 1, int(q * k)); go(pts[i], an + (1 if j % 2 else -1) * r.uniform(.45, .85), L * (.52 if d == 0 else .46) * (1.15 - .7 * q) * r.uniform(.7, 1.15), w * .56, d + 1)
        for i in range(k): p.d.line([pts[i][0], pts[i][1] - w * S * .5, pts[i + 1][0], pts[i + 1][1] - w * S * .5], fill=(206, 214, 226, 255), width=max(1, int(w * S * .42))) if r.random() < .55 else None
    go((n / 2, n * .99), -math.pi / 2, n * .9, 3.4, 0); return p.done()

def noise(n, beta, lo, hi, seed):
    r = np.random.default_rng(seed); f = np.hypot(np.fft.fftfreq(n)[None] * n, np.fft.fftfreq(n)[:, None] * n); f[0, 0] = 1; a = f ** (-beta / 2) * ((f >= lo) & (f <= hi)); a[0, 0] = 0; v = np.real(np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * a)); return (v - v.mean()) / v.std()

def snow_card(seed):
    """Lumps of snow that lie along a branch and its side twigs."""
    n = CARD; r = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n] / n; f = np.zeros((n, n))
    def blob(cx, cy, rx, ry, k): nonlocal f; f = np.maximum(f, k * np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)))
    for i in range(16):
        q = i / 15; w = .34 * math.sin(min(1, (1 - q) * 1.15 + .08) * math.pi / 2); cy = .95 - .88 * q; blob(.5 + r.normal() * .015, cy, .10, .07, 1.3)
        for sg in (-1, 1):
            for t in (.35, .65, .95): blob(.5 + sg * w * t, cy - .10 * t, .062 * r.uniform(.7, 1.3), .045 * r.uniform(.8, 1.3), 1.15 * (1 - .3 * t) * r.uniform(.75, 1.1))
    f = gaussian_filter(f, 4) + .10 * noise(n, 2.2, 5, 60, seed) + .03 * noise(n, 1, 40, 200, seed + 1); al = np.clip((f - .52) / .05 + .5, 0, 1); h = gaussian_filter(np.clip(f, 0, 1.3), 3); gy = np.gradient(h, axis=0) * 26
    c = np.clip(.95 - .10 * np.clip(1 - f, 0, 1) + gy * .35, .74, 1)[..., None] * np.array([.955, .975, 1.0]); return np.dstack([c, al])

def mix_card():
    """Three barks side by side (left half) and dry grass (right half)."""
    n = CARD; w = n // 6; a = np.ones((n, n, 4)); r = np.random.default_rng(5); y, x = np.mgrid[0:n, 0:w]
    cr = np.abs(map_coordinates(noise(n, 2.4, 8, 90, 3), [y * .28, x * 1.0], order=1, mode='wrap')); gr = noise(n, 1.4, 8, 200, 4)[:, :w] * .06
    for i, (lo, hi) in enumerate((((.17, .14, .125), (.44, .39, .36)), ((.30, .17, .10), (.70, .46, .30)), ((.62, .61, .59), (.86, .85, .83)))): t = np.clip(cr * 1.5 + gr, 0, 1)[..., None]; a[:, i * w:(i + 1) * w, :3] = np.array(lo) * (1 - t) + np.array(hi) * t
    for _ in range(150): yy, xx, l = r.integers(0, n - 7), 2 * w + r.integers(0, w - 6), r.integers(8, 46); a[yy:yy + r.integers(2, 6), xx:min(3 * w, xx + l), :3] = (.13, .12, .12)
    p = Paint(8); q = p.r
    for _ in range(170):
        x0 = p.n * (.5 + q.normal() * .055); an = -math.pi / 2 + q.normal() * .30; L = p.n * q.uniform(.35, .92); pt = (x0, p.n * .995); c = (q.uniform(150, 205), q.uniform(125, 168), q.uniform(82, 112))
        for i in range(9): an += q.normal() * .02 + (an + math.pi / 2) * .07; nx = (pt[0] + math.cos(an) * L / 9, pt[1] + math.sin(an) * L / 9); p.line(pt, nx, c, 3.4 * (1 - .75 * i / 9), q.uniform(.85, 1.1)); pt = nx
    g = p.done(); a[:, n // 2:] = g[:, ::2]; return a

def cards():
    c = [spruce_card(1, .97), spruce_card(4, .82), pine_card(3), snow_card(5), twig_card(6), mix_card()]; im = np.vstack([np.hstack(c[:3]), np.hstack(c[3:])]); im = (np.clip(im, 0, 1) * 255).round().astype('uint8')
    Image.fromarray(im).save(f'{WORK}/cards.png'); Image.fromarray(im).save(f'{OUT}/textures/spruce_branch.webp', quality=84, method=6, exact=True)

# ------------------------------------------------------------------ plants
class Plant:
    def __init__(self, seed): self.r = np.random.default_rng(seed); self.V, self.U, self.N, self.A, self.S, self.T = [], [], [], [], [], []
    def grid(self, pts, uvs, nn, ao, cols, level=0):
        b = len(self.V); self.V += pts; self.U += uvs; self.N += nn; self.A += ao; self.S += [level] * len(pts)
        for i in range(len(pts) // cols - 1):
            for k in range(cols - 1): a = b + i * cols + k; self.T += [(a, a + 1, a + cols), (a + 1, a + cols + 1, a + cols)]
    def trunk(self, path, radii, bark, seg=7, dark=.75):
        pts, uv, nn, ao = [], [], [], []; h = 0
        for j, (p, q) in enumerate(zip(path, radii)):
            h += 0 if not j else np.linalg.norm(np.subtract(p, path[j - 1]))
            for k in range(seg + 1): a = k / seg * math.tau; pts.append((p[0] + math.cos(a) * q, p[1], p[2] + math.sin(a) * q)); u, v = uv_card(MIX, (bark + .08 + .84 * k / seg) / 6, abs((h * .22) % 2 - 1)); uv.append((u, v)); nn.append((math.cos(a), .05, math.sin(a))); ao.append(dark)
        self.grid(pts, uv, nn, ao, seg + 1)
    def branch(self, root, d, up, l, wd, droop, card, light, pillow=0, hang=0.0, roll=0.0):
        """Card that bends down and lifts its tip again, a hanging fringe and the snow that lies on it."""
        r = self.r; sd = np.array([-d[2], 0, d[0]]); at = lambda t: np.asarray(root) + d * l * t + np.array([0, l * (up * t - droop * t * t + .16 * droop * t ** 4), 0]); sdr = sd * math.cos(roll) + np.array([0, math.sin(roll), 0]); pts, uv, nn, ao = [], [], [], []
        for j in range(4):
            t = j / 3; c = at(t); w = wd * (1 if j else .5); sag = np.array([0, -.2 * w, 0]); o = d * (.3 + .5 * t) + np.array([0, .75, 0]); lum = light * (.42 + .58 * t ** .8)
            for sg in (-1, 1): pts.append(tuple(c + sdr * w * sg + sag)); uv.append(uv_card(card, .5 + .5 * sg, t)); nn.append(tuple(o + sdr * .5 * sg)); ao.append(lum)
        self.grid(pts, uv, nn, ao, 2)
        if hang:
            pts, uv, nn, ao = [], [], [], []; half = 1 if r.random() < .5 else -1; tw = r.uniform(-.3, .3)
            for j in range(3):
                t = .05 + .95 * j / 2; c = at(t); dn = np.array([0, -hang * (1 - .45 * t), 0]) + sd * tw * hang + d * .1 * hang
                pts += [tuple(c), tuple(c + dn)]; uv += [uv_card(card, .5, t), uv_card(card, .5 + .46 * half, t)]; nn += [tuple(d * .8 + np.array([0, .25, 0])), tuple(d * .9)]; ao += [light * (.35 + .5 * t), light * (.3 + .5 * t)]
            self.grid(pts, uv, nn, ao, 2)
        if pillow:
            pts, uv, nn, ao = [], [], [], []; hi = pillow * (.05 + .10 * wd)
            for j in range(4):
                t = .1 + .92 * j / 3; c = at(min(t, 1)); w = wd * .86 * (1 if j else .6); dome = hi * (1.1 - .45 * t)
                for k, sg in enumerate((-1, 0, 1)): pts.append(tuple(c + sdr * w * sg + np.array([0, (dome if sg == 0 else -.2 * w + .02), 0]))); uv.append(uv_card(SNOW, .5 + .5 * sg, min(t, 1))); nn.append(tuple(d * (.15 + .45 * t) + sdr * .62 * sg + np.array([0, .9, 0]))); ao.append(light * (.72 + .28 * t) if sg == 0 else light * (.58 + .3 * t))
            self.grid(pts, uv, nn, ao, 3, r.integers(12, 250))
    def data(self):
        N = np.array(self.N, float); return np.array(self.V), np.array(self.U), N / np.linalg.norm(N, axis=1, keepdims=True), np.clip(np.array(self.A), 0, 1), np.array(self.S), np.array(self.T)

def around(r, off, k, n, j=.25): a = off + k / n * math.tau + r.uniform(-j, j); return np.array([math.cos(a), 0, math.sin(a)])

def spruce(seed, H, R, whorls, per, droop, pillow, full=1.0, power=.9, card=.6):
    p = Plant(seed); r = p.r; lean = r.normal(size=2) * .008 * H; axis = lambda q: np.array([lean[0] * q * q, H * q, lean[1] * q * q]); p.trunk([axis(-.04), axis(.2), axis(.55), axis(.99)], [.017 * H, .012 * H, .007 * H, .0015 * H], 0, dark=.5)
    side = r.uniform(0, 6.28)
    for w in range(whorls):
        q = float(np.clip((w + r.uniform(-.3, .3)) / whorls, 0, 1)); y = .06 + .925 * (1 - (1 - q) ** 1.3); lump = r.uniform(.78, 1.1); L = R * (1 - q) ** power * lump * (1 - .3 * max(0, .14 - q) / .14) + .10 + .004 * H; n = max(4, int(round(per * (1 - .35 * q)))); off = r.uniform(0, 6.28)
        for k in range(n):
            if r.random() > full: continue
            d = around(r, off, k, n); l = L * r.uniform(.74, 1.14) * (1 + .12 * (d[0] * math.cos(side) + d[2] * math.sin(side))); p.branch(axis(y), d, .62 * q ** 1.4 - .10 + r.uniform(-.09, .09), l, l * r.uniform(.42, .56) * (1 + .25 * q), droop * r.uniform(.8, 1.2), SPRUCE if r.random() < card else SPRUCE2, .55 + .45 * q, pillow, l * r.uniform(.28, .44), r.uniform(-.3, .3))
    top = axis(.985); p.branch(top - np.array([0, .05 * H ** .6, 0]), np.array([1., 0, 0]), 5, .06 * H ** .7, .05 * H ** .6, 0, SPRUCE2, 1); return p.data()

def pine(seed, H, crown, spread, whorls, pillow):
    p = Plant(seed); r = p.r; b = r.normal(size=2) * .035 * H; axis = lambda q: np.array([b[0] * math.sin(q * 2.6), H * q, b[1] * math.sin(q * 3.1)]); p.trunk([axis(q) for q in (-.03, .15, .4)], [.017 * H, .013 * H, .011 * H], 0, 8); p.trunk([axis(q) for q in (.4, .62, .8, .96)], [.011 * H, .0085 * H, .005 * H, .001 * H], 1, 7, .95)
    for w in range(whorls):
        q = max(0., (w + r.uniform(-.3, .3)) / whorls); y = crown + (.97 - crown) * q; L = spread * (1 - .72 * q ** 1.6) * r.uniform(.7, 1.1) * (.7 if w == 0 else 1); n = r.integers(3, 6); off = r.uniform(0, 6.28)
        for k in range(n):
            d = around(r, off, k, n, .4); l = L * r.uniform(.6, 1.1); up = .18 + .5 * q; o = axis(y); tip = o + d * l * .8 + np.array([0, l * up * .8, 0]); p.trunk([o, (o + tip) / 2 + np.array([0, -.03 * l, 0]), tip], [.0042 * H * (1 - .5 * q), .003 * H * (1 - .5 * q), .0012 * H], 1, 4, .8)
            for t, s in ((.45, .62), (.72, .8), (.95, .9), (.95, .7)):
                c = o + (tip - o) * t; a = r.uniform(-.9, .9) if t < .9 else r.uniform(-.35, .35) + (.7 if s == .7 else 0); dd = np.array([d[0] * math.cos(a) - d[2] * math.sin(a), 0, d[0] * math.sin(a) + d[2] * math.cos(a)]); m = max(.75, l * .52) * s * r.uniform(.85, 1.2); p.branch(c, dd, .42 + r.uniform(-.2, .25), m, m * .62, .25, PINE, .6 + .4 * q, pillow, 0, r.uniform(-.5, .5))
    return p.data()

def larch(seed, H, R, whorls, per):
    p = Plant(seed); r = p.r; axis = lambda q: np.array([0, H * q, 0]); p.trunk([axis(-.04), axis(.3), axis(.7), axis(.99)], [.017 * H, .012 * H, .006 * H, .001 * H], 0, dark=.8)
    for w in range(whorls):
        q = w / whorls; y = .10 + .88 * q; L = R * (1 - q) ** .8 * r.uniform(.7, 1.1) + .2; n = per; off = r.uniform(0, 6.28)
        for k in range(n):
            if r.random() < .8: l = L * r.uniform(.7, 1.1); p.branch(axis(y), around(r, off, k, n), .1 + .4 * q + r.uniform(-.1, .1), l, l * .42, .32, TWIG, .9, .3 if r.random() < .16 else 0, l * .3 if r.random() < .6 else 0, r.uniform(-.6, .6))
    return p.data()

def broad(seed, H, spread, stems, bark, pillow, low=.3, thick=.011):
    """Birch and willow bush: stems, limbs and twig cards."""
    p = Plant(seed); r = p.r
    for s in range(stems):
        a = r.uniform(0, 6.28); lean = spread * (.75 if stems > 1 else .06) * r.uniform(.5, 1); h = H * r.uniform(.75, 1) if stems > 1 else H; ax = lambda q, a=a, lean=lean, h=h: np.array([math.cos(a) * lean * max(q, 0) ** 1.3, h * q, math.sin(a) * lean * max(q, 0) ** 1.3]); p.trunk([ax(q) for q in (-.04, .3, .65, .97)], [thick * h, thick * .75 * h, thick * .4 * h, thick * .08 * h], bark, 6 if stems == 1 else 4, .95)
        m = 22 if stems == 1 else 6
        for j in range(m):
            q = low + (.95 - low) * j / m; d = around(r, j * 2.4, 0, 1, .4); l = (spread if stems == 1 else spread * .6) * math.sin(min(1, (1 - q) * 1.5 + .22) * math.pi / 2) * r.uniform(.7, 1.1); o = ax(q); up = .95 if stems == 1 else .7
            if stems == 1: p.trunk([o, o + d * l * .4 + np.array([0, l * .36, 0])], [thick * .32 * h * (1 - .7 * q), thick * .10 * h], bark, 4, .8); o = o + d * l * .22 + np.array([0, l * .2, 0])
            p.branch(o, d, up, l, l * .55, .42, TWIG, .95, pillow if r.random() < .6 else 0, l * .4 if stems == 1 else 0, r.uniform(-.7, .7)); d2 = np.array([-d[2], 0, d[0]]) * (1 if j % 2 else -1); p.branch(o, d2, up * 1.1, l * .75, l * .4, .4, TWIG, .9, 0, 0, r.uniform(-1, 1))
    return p.data()

def grass(seed, H):
    p = Plant(seed)
    for k in range(4):
        a = k * .8 + p.r.uniform(-.2, .2); d = np.array([math.cos(a), 0, math.sin(a)]) * H * .5; o = p.r.normal(size=3) * [.12, 0, .12] * H; q = [(tuple(o + d * s + np.array([0, h * H, 0]))) for h in (-.05, 1) for s in (-1, 1)]; p.grid(q, [uv_card(MIX, .5 + .5 * u, v) for v in (0.01, 1) for u in (.01, .99)], [(0, 1, 0)] * 4, [.7, .7, 1, 1], 2)
    return p.data()

# name, height, half width, near model, impostor
KINDS = [
    ('spruce_0', 18, 3.1, lambda: spruce(3, 18, 3.0, 23, 6, .52, 1), lambda: spruce(3, 18, 3.0, 34, 8, .52, 1)),
    ('spruce_1', 24, 3.3, lambda: spruce(5, 24, 3.2, 27, 6, .6, 1, .95), lambda: spruce(5, 24, 3.2, 42, 8, .6, 1, .95)),
    ('spruce_2', 16, 1.7, lambda: spruce(8, 16, 1.55, 24, 6, .85, 1.1, .92, .6), lambda: spruce(8, 16, 1.55, 38, 7, .85, 1.1, .92, .6)),
    ('spruce_3', 20, 2.1, lambda: spruce(9, 20, 1.95, 27, 6, .75, 1.1, .9, .7), lambda: spruce(9, 20, 1.95, 42, 7, .75, 1.1, .9, .7)),
    ('spruce_4', 7.5, 1.7, lambda: spruce(12, 7.5, 1.5, 17, 6, .42, 1.1, .92, .95), lambda: spruce(12, 7.5, 1.5, 24, 7, .42, 1.1, .92, .95)),
    ('spruce_5', 3.2, 1.0, lambda: spruce(14, 3.2, .9, 9, 6, .5, 1.7, 1, .95), lambda: spruce(14, 3.2, .9, 11, 7, .5, 1.7, 1, .95)),
    ('pine_0', 19, 3.7, lambda: pine(21, 19, .46, 3.3, 9, .8), lambda: pine(21, 19, .46, 3.3, 14, .8)),
    ('pine_1', 13, 3.1, lambda: pine(25, 13, .30, 2.8, 9, .8), lambda: pine(25, 13, .30, 2.8, 14, .8)),
    ('birch_0', 13, 3.2, lambda: broad(31, 13, 2.9, 1, 2, 0), lambda: broad(31, 13, 2.9, 1, 2, 0)),
    ('birch_1', 10, 2.5, lambda: broad(35, 10, 2.3, 1, 2, 0, .24), lambda: broad(35, 10, 2.3, 1, 2, 0, .24)),
    ('larch_0', 20, 3.2, lambda: larch(41, 20, 2.9, 30, 6), lambda: larch(41, 20, 2.9, 44, 7)),
    ('bush_0', 2.3, 1.5, lambda: broad(51, 2.3, 1.2, 7, 0, .8, .2, .012), lambda: broad(51, 2.3, 1.2, 9, 0, .8, .2, .012)),
    ('bush_1', 1.2, 1.0, lambda: broad(55, 1.2, .9, 6, 0, 2.2, .15, .012), lambda: broad(55, 1.2, .9, 8, 0, 2.2, .15, .012)),
    ('spruce_6', 1.5, .62, lambda: spruce(61, 1.5, .5, 6, 5, .45, 2, 1, .9), lambda: spruce(61, 1.5, .5, 8, 6, .45, 2, 1, .9)),
    ('grass_0', .75, .55, lambda: grass(71, .75), lambda: grass(71, .75)),
    ('spruce_7', 21, 2.6, lambda: spruce(75, 21, 2.7, 24, 6, .55, .9, .74, .8, .3), lambda: spruce(75, 21, 2.7, 36, 7, .55, .9, .74, .8, .3)),
]
span = lambda i: max(KINDS[i][1] * 1.04, KINDS[i][2] * 2 * CELL[1] / CELL[0] * 1.03)

def write(path, V, U, N, A, S, T):
    g = Glb(); m = g.mesh('tree', V, N, T, np.stack([U[:, 0], 1 - U[:, 1]], 1), extra={'_SHADE': np.stack([np.round(A * 255), S], 1).astype('uint8')}); g.node(name='tree', mesh=m); g.write(path)

def cells(ids):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.cycles.transparent_max_bounces = 32; sc.cycles.max_bounces = 2; sc.render.threads_mode = 'FIXED'; sc.render.threads = 1; sc.render.resolution_x, sc.render.resolution_y = CELL
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi / 2, 0, 0); img = bpy.data.images.load(f'{WORK}/cards.png'); img.colorspace_settings.name = 'Non-Color'
    def material(kind):
        m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); new, link = t.nodes.new, t.links.new; o = new('ShaderNodeOutputMaterial'); tx = new('ShaderNodeTexImage'); tx.image = img
        if kind == 'albedo': sh = new('ShaderNodeBsdfDiffuse'); link(tx.outputs['Color'], sh.inputs[0])
        else: at = new('ShaderNodeAttribute'); at.attribute_name = kind; sh = new('ShaderNodeEmission'); link(at.outputs['Vector'], sh.inputs[0])
        tr, mx, gt = new('ShaderNodeBsdfTransparent'), new('ShaderNodeMixShader'), new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .4; link(tx.outputs['Alpha'], gt.inputs[0]); link(gt.outputs[0], mx.inputs[0]); link(tr.outputs[0], mx.inputs[1]); link(sh.outputs[0], mx.inputs[2]); link(mx.outputs[0], o.inputs[0]); return m
    mats = {k: material(k) for k in ('albedo', 'nn', 'snow')}
    def shot(name, V, U, T, attrs, mat, samples):
        me = bpy.data.meshes.new('t'); me.from_pydata([(a, -c, b) for a, b, c in V], [], T.tolist()); me.uv_layers.new(name='u').data.foreach_set('uv', np.stack([U[T.ravel(), 0], 1 - U[T.ravel(), 1]], 1).astype('f').ravel())
        for k, v in attrs.items(): me.attributes.new(k, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', v.astype('f').ravel())
        me.materials.append(mats[mat]); ob = bpy.data.objects.new('t', me); sc.collection.objects.link(ob); sc.cycles.samples = samples; sc.render.filepath = f'{WORK}/{name}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(ob)
    for i in ids:
        name, H, _, near, far = KINDS[i]; write(f'{OUT}/models/{name}.glb', *near()); V, U, N, A, S, T = far(); cam.ortho_scale = span(i); co.location = (0, -60, span(i) / 2 - .02 * H)
        side = np.stack([N[:, 0], N[:, 1], np.abs(N[:, 2])], 1) * .5 + .5; at = dict(nn=side, snow=np.repeat((S / 255.)[:, None], 3, 1)); plant = T[S[T[:, 0]] == 0]
        shot(f'{name}_a', V, U, plant, at, 'albedo', 40); shot(f'{name}_n', V, U, T, at, 'nn', 24); shot(f'{name}_s', V, U, T, at, 'snow', 24); print(name, len(T), flush=True)

def pack():
    load = lambda n: np.asarray(Image.open(f'{WORK}/{n}.png').convert('RGBA')).astype(float) / 255; rows_a, rows_n = [[], []], [[], []]
    def bleed(c, al): k = distance_transform_edt(al < .5, return_distances=False, return_indices=True); return (c / np.maximum(al, .05)[..., None])[k[0], k[1]]
    for i, (name, *_) in enumerate(KINDS):
        a, n, s = (load(f'{name}_{k}') for k in 'ans'); al = n[..., 3]; nn = bleed(n[..., :3], al); lv = bleed(s[..., :3], al)[..., 0]; nn[..., 2] = np.where(lv > .03, 1 - .9 * lv, 0); rows_a[i // 8].append(np.dstack([bleed(a[..., :3], a[..., 3]), al])); rows_n[i // 8].append(nn)
    A, N = (np.vstack([np.hstack(r) for r in x]) for x in (rows_a, rows_n)); q = lambda x: Image.fromarray((np.clip(x, 0, 1) * 255).round().astype('uint8'))
    q(A).save(f'{OUT}/textures/trees.webp', quality=86, method=6, exact=True); q(N).save(f'{OUT}/textures/trees_normal.webp', quality=84, method=6); q(A).save(f'{WORK}/trees.png'); print([[KINDS[i][1], round(span(i), 2)] for i in range(len(KINDS))])

def rocks():
    """Boulders: spheres cut by planes, then weathered. Clods: the same, smaller and rounder."""
    f = (1 + 5 ** .5) / 2; v = np.array([(-1, f, 0), (1, f, 0), (-1, -f, 0), (1, -f, 0), (0, -1, f), (0, 1, f), (0, -1, -f), (0, 1, -f), (f, 0, -1), (f, 0, 1), (-f, 0, -1), (-f, 0, 1)], float); t = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
    def split(v, t):
        v = list(map(tuple, v / np.linalg.norm(v, axis=1, keepdims=True))); ids = {}
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in ids: m = np.add(v[a], v[b]); ids[k] = len(v); v.append(tuple(m / np.linalg.norm(m)))
            return ids[k]
        tris = np.array([q for a, b, c in t for m in [(mid(a, b), mid(b, c), mid(c, a))] for q in ((a, m[0], m[2]), (b, m[1], m[0]), (c, m[2], m[1]), m)]); return np.array(v), tris
    for name, seed, div, cuts, depth, squash in (('rock_0', 1, 3, 13, .62, (1.2, .72, .9)), ('rock_1', 2, 3, 10, .58, (.9, 1.0, .8)), ('rock_2', 3, 2, 12, .66, (1.4, .5, 1.0)), ('clod_0', 4, 1, 5, .8, (1.1, .8, .9))):
        r = np.random.default_rng(seed); V, T = v, t
        for _ in range(div): V, T = split(V, T)
        V = V / np.linalg.norm(V, axis=1, keepdims=True); P = V.copy()
        for _ in range(cuts): n = r.normal(size=3); n /= np.linalg.norm(n); h = r.uniform(depth, .95); o = P @ n - h; P -= np.clip(o, 0, None)[:, None] * n * .94
        w = r.normal(size=(6, 3)) * 3.2; P *= 1 + .035 * np.sin(P @ w.T + r.uniform(0, 6, 6)).sum(1, keepdims=True); P = P * squash
        n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
        for k in range(3): np.add.at(N, T[:, k], n)
        g = Glb(); m = g.mesh(name, P, N / np.linalg.norm(N, axis=1, keepdims=True), T); g.node(name=name, mesh=m); g.write(f'{OUT}/models/{name}.glb'); print(name, len(T))

if STEP == 'cards': cards()
elif STEP == 'rocks': rocks()
elif STEP == 'models': [write(f'{OUT}/models/{k[0]}.glb', *k[3]()) for k in KINDS]
elif STEP == 'pack': pack()
else: cells([int(i) for i in sys.argv[4].split(',')])
