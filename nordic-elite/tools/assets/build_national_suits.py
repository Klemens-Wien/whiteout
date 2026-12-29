"""National race suits: 15 nations x 2 disciplines, painted in body space and stored as signed distance fields.
Usage: build_national_suits.py <public/assets>   Output: suits/<CODE>.webp (grey, 1024 x 1536: columns jump | ski, rows colour B, C, D) and textures/suit_shade.webp"""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from multiprocessing import Pool
from scipy.ndimage import distance_transform_edt, gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pygltf_read as R
OUT = sys.argv[1]; N = 2048; J = {k: np.array(v) for k, v in json.load(open(OUT + '/models/athlete_rig.json'))['m']['joints'].items()}
M = R.load(OUT + '/models/athlete_m.glb')['suit']
def raster(mesh, n):
    p, uv, idx = mesh['POSITION'], mesh['TEXCOORD_0'], mesh['indices']; pos = np.zeros((n, n, 3)); hit = np.zeros((n, n), bool); q = np.c_[uv[:, 0] * n, (1 - uv[:, 1]) * n] - .5
    for tight, t in [(-.04, t) for t in idx] + [(0, t) for t in idx]:   # neighbours overlap by a rim, the own triangle has the last word
        a, b, c = q[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2; x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, n), min(y1, n)
        det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(det) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / det; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / det; l2 = 1 - l0 - l1; k = (l0 >= tight) & (l1 >= tight) & (l2 >= tight)
        yy, xx = Y[k], X[k]; pos[yy, xx] = np.stack([l0[k], l1[k], l2[k]], 1) @ p[t]; hit[yy, xx] = True
    i = distance_transform_edt(~hit, return_distances=False, return_indices=True); return pos[i[0], i[1]], hit
P, hit = raster(M, N); x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x)
def seg(a, b):
    A, B = J[a].copy(), J[b].copy(); A[0], B[0] = abs(A[0]), abs(B[0]); d = B - A; q = np.stack([ax, y, z], -1) - A; t = (q @ d) / (d @ d); r = q - t[..., None] * d; return t, r, np.linalg.norm(r, axis=-1), d / np.linalg.norm(d)
ta, ra, da, ea = seg('armL', 'foreL'); tf, rf, df, ef = seg('foreL', 'handL'); tt, rt, _, _ = seg('thighL', 'shinL'); ts, rs, _, _ = seg('shinL', 'footL')
Arm = (ax > J['armL'][0] + .01) & (y > J['handL'][1] - .1) & (np.minimum(da, df) < .12) & (ta > .05); Leg = (y < J['thighL'][1] - .02) & ~Arm; Torso = ~Arm & ~Leg
hip, che, nek = J['hips'][1], J['chest'][1], J['neck'][1]; ang = np.degrees(np.arctan2(ax, z - J['chest'][2])); k = tf < 0
u = np.where(k, np.clip(ta, 0, 1), 1 + np.clip(tf, 0, 1.2)); r_, e_ = np.where(k[..., None], ra, rf), np.where(k[..., None], ea, ef); o = np.stack([-e_[..., 1], e_[..., 0], 0 * u], -1); phi = np.degrees(np.arctan2((r_ * o).sum(-1), r_[..., 2]))          # 90 = outside of the arm, 0 = front
lu = np.where(y > J['shinL'][1], np.clip(tt, 0, 1), 1 + np.clip(ts, 0, 1.2)); th = np.degrees(np.arctan2(np.where(lu < 1, rt[..., 0], rs[..., 0]), np.where(lu < 1, rt[..., 2], rs[..., 2])))                       # 90 = outside of the leg, 0 = front
L_, R_ = x > 0, x < 0; dy = y - hip; H = nek - hip; T0 = np.zeros((N, N), bool); T1 = ~T0; wrap = lambda a: (a + 180) % 360 - 180; ot, oa = np.abs(wrap(th - 90)), np.abs(wrap(phi - 90)); slt, sla = np.cos(np.radians(th - 90)), np.cos(np.radians(phi - 90)); tri = lambda v: np.abs(v % 1 - .5) * 2
yoke = lambda d, s: y > nek - d + s * ax; chev = lambda at, s, w: np.abs(dy - at * H - s * ax) < w / 2; diag = lambda at, s, w: np.abs(dy - at * H - s * x) < w / 2; over = lambda at, s: dy > at * H + s * x; sidep = lambda w: np.abs(ang - 92) < w; bar = lambda v, a, b: (v > a) & (v < b)
ab = lambda a, b, s=0: bar(u + s * sla, a, b); lb = lambda a, b, s=0: bar(lu + s * slt, a, b); lout = lambda w, t=0: ot < w * (1 - t * lu / 2); aout = lambda w, t=0: oa < w * (1 - t * u / 2); saw = lambda v, per, duty: (v / per) % 1 < duty
peaks = lambda at, amp, n: dy < at * H + amp * (1 - tri(ang / 180 * n + .5)); lp = lambda at, amp, n: lu > at - amp * (1 - tri(th / 360 * n)); ap = lambda at, amp, n: u > at - amp * (1 - tri(phi / 360 * n))
star = lambda cu, cv, r, a, b: (lambda X, Y: (lambda rr, an: rr < r * .5 / np.maximum(np.cos((an % (2 * np.pi / 5)) - np.pi / 5) * .55 + .12, .2) * .72)(np.hypot(X, Y), np.arctan2(X, Y) + np.pi / 5))(a - cu, b - cv)
def S(t=T0, a=T0, l=T0): return (t & Torso) | (a & Arm) | (l & Leg)
arc = lambda cx, cy, r0, w: np.abs(np.hypot(x - cx, y - cy) - r0) < w / 2
D = {
 'AUT': (lambda: (S(yoke(.17, .5), ab(1.2, 1.62, .06), lout(30, .75) & (lu < 1.1)), S(chev((nek - .186 - hip) / H, .5, .016), ab(1.12, 1.17, .06) | ab(1.66, 1.71, .06), lb(1.62, 2.3, .1)), S(sidep(16), oa > 148, (ot > 150) & (lu < 1)), 0),
         lambda: (S(chev(.78, -.55, .07) | chev(.6, -.55, .035), ab(-.1, .42, .12) | ab(1.55, 1.7), lb(.42, .62, .16) | lb(.72, .8, .16) | lb(.88, .92, .16)), S(chev(.7, -.55, .012), ab(.46, .5, .12), lb(1.3, 2.3, .16)), S(sidep(26), oa > 130, (ot > 128) & (lu < 1.05)), 0)),
 'NOR': (lambda: (S(peaks(.5, .06, 9), ab(.62, 2.3), lp(.42, .14, 6)), S(~peaks(.5, .06, 9) & peaks(.54, .06, 9), ab(.52, .6), lp(.36, .14, 6) & ~lp(.42, .14, 6)), S(dy > .9 * H, ab(1.7, 2.3), lb(1.68, 2.3)), 1),
         lambda: (S(T0, ap(.5, .22, 5), T1), S(chev(.72, -.7, .02) | chev(.66, -.7, .02), ap(.42, .22, 5) & ~ap(.5, .22, 5) | ab(1.6, 1.66), lout(8) | lb(1.38, 1.44)), S(sidep(20), ab(1.72, 2.3), lb(1.5, 2.3) | (lout(26) & ~lout(17) & (lu < 1.38))), 1)),
 'GER': (lambda: (S(diag(.55, -.75, .085), ab(.45, .85, .1) & L_, lout(22, .3) & R_), S(diag(.42, -.75, .03), (ab(.92, 1.0, .1) & L_) | (ab(1.5, 1.62) & R_), (lout(22, .3) & L_) | lb(1.66, 1.74)), S(yoke(.12, .3), ab(1.74, 2.3), ot > 140), 1),
         lambda: (S(over(.62, -.8), (u < 1.35) & L_, lb(.5, .8, -.2) | lb(1.5, 2.3)), S(diag(.6, -.8, .035), (ab(1.35, 1.46) & L_) | (aout(14) & R_), lb(.84, .96, -.2) | lb(1.42, 1.48)), S(sidep(18), oa > 140, ot > 145), 1)),
 'FIN': (lambda: (S(chev(.62, .35, .055) | chev(.5, .35, .02), ab(.5, .78) | ab(1.4, 1.5), lb(.95, 2.3, -.12)), S(sidep(14), ab(1.62, 2.3), lb(.84, .9, -.12)), S(dy > .93 * H, T0, lb(1.7, 2.3)), 0),
         lambda: (S(sidep(34), (oa > 95) | ab(1.55, 2.3), (lout(150) & (lu > .55 + .5 * ot / 180)) | (ot > 120)), S(chev(.8, .5, .03), ab(.2, .3, .1) | ab(.38, .42, .1), lb(.18, .28, -.1) | lb(.34, .38, -.1)), S(chev(.68, .5, .012), T0, lb(1.55, 2.3)), 0)),
 'SWE': (lambda: (S(diag(.72, .8, .05) | diag(.58, .8, .03) | diag(.48, .8, .015), ab(.55, .72, .1) | ab(.8, .88, .1) | ab(.95, .98, .1), lb(1.25, 1.75, .1)), S(sidep(12), ab(1.6, 1.68), lb(1.8, 1.86, .1)), S(yoke(.1, .2), oa > 140, (ot > 135) & (lu < 1.2)), 0),
         lambda: (S(sidep(22), aout(24, .4), lout(28, -.2)), S(yoke(.1, .1), ab(1.7, 1.78), lb(1.58, 1.64)), S(dy < .35 * H, ab(1.0, 1.55) & ~aout(24, .4), (lu > .9) & ~lout(28, -.2)), 0)),
 'SUI': (lambda: (S(over(.35, 1.3) & over(.45, -1.0), ab(-.1, .5, -.2), lb(.7, 1.08, .25)), S(diag(.35, 1.3, .014) | diag(.45, -1.0, .014), ab(.52, .56, -.2), lb(1.1, 1.14, .25)), S(sidep(18), ab(1.5, 2.3), lb(1.55, 2.3)), 0),
         lambda: (S(chev(.7, .0, .16), ab(.7, 1.3), (lu < .35 + .22 * slt)), S(T0, ab(1.34, 1.4) | ab(.6, .66), bar(lu - .22 * slt, .35, .4)), S(sidep(24), oa > 128, lb(1.3, 2.3, -.15)), 0)),
 'FRA': (lambda: (S(ax < .035 + .10 * np.clip(dy / H, 0, 1), (u > .3) & L_ & (u < 1.6), lout(20) & L_), S(bar(ax - .035 - .10 * np.clip(dy / H, 0, 1), 0, .014), ((u > .3) & R_ & (u < 1.6)) | (ab(1.6, 1.68) & L_), (lout(20) & R_) | lb(1.62, 1.68)), S(dy < .2 * H, ab(1.7, 2.3), lb(1.72, 2.3)), 0),
         lambda: (S(over(.7, .5), saw(u + .25 * sla, .34, .3) & (u < 1.5), lb(.15, .3, .3) | lb(.42, .5, .3)), S(diag(.66, .5, .03), ab(1.55, 1.68), lb(.55, .72, .3)), S(sidep(20), oa > 140, lb(1.05, 2.3, .3)), 0)),
 'SLO': (lambda: (S(peaks(.62, .13, 4), ap(.75, .35, 3), lp(.75, .3, 3)), S(~peaks(.62, .13, 4) & peaks(.67, .13, 4), ap(.62, .35, 3) & ~ap(.75, .35, 3), lp(.66, .3, 3) & ~lp(.75, .3, 3)), S(peaks(.36, .1, 5), ap(1.45, .25, 3), lp(1.4, .3, 3)), 1),
         lambda: (S(sidep(30) & (dy < .8 * H), aout(40, .9), lout(46, .9)), S(chev(.8, -.4, .03) | chev(.72, -.4, .015), aout(52, .9) & ~aout(40, .9), lout(60, .9) & ~lout(46, .9)), S(dy < .25 * H, ab(1.62, 2.3), lp(1.35, .25, 4)), 1)),
 'JPN': (lambda: (S(arc(.16, nek, .20, .05) | arc(.16, nek, .30, .03) | arc(.16, nek, .37, .014), (u < .55) & L_, lb(1.12, 2.3, .1)), S(T0, ab(.6, .63) & L_ | ab(1.62, 1.66), lb(1.04, 1.08, .1)), S(sidep(10), ab(1.7, 2.3), lb(1.75, 2.3)), 0),
         lambda: (S(over(.85, -.6), (ab(1.05, 1.6) & R_) | ((u < 1.6) & L_), (lout(60) & L_ & (lu < 1.3)) | (lb(.5, .75) & R_) | lb(1.42, 1.5)), S(diag(.81, -.6, .012), ab(1.64, 1.68), lb(1.54, 1.57)), S(sidep(14), ab(1.72, 2.3), lb(1.62, 2.3)), 0)),
 'ITA': (lambda: (S(chev(.7, .25, .05), ab(1.1, 1.24), lb(.55, .66, -.1)), S(chev(.58, .25, .05), ab(1.3, 1.44), lb(.72, .83, -.1)), S(yoke(.09, .1) | sidep(14), (u > 1.5) | (oa > 145), lb(1.35, 2.3, -.1)), 0),
         lambda: (S(diag(.62, 1.1, .045), aout(16), lout(13) | lb(1.5, 1.56)), S(diag(.48, 1.1, .045), aout(34) & ~aout(16), lout(28) & ~lout(13)), S(over(.95, 1.1), ab(1.64, 2.3), lb(1.6, 2.3)), 0)),
 'POL': (lambda: (S(dy < (.5 + .05 * np.sign(np.sin(ang / 11))) * H, ab(.85, 2.3), T1), S(T0, ab(1.55, 1.62), lb(.3, .44, .15) | lb(.52, .57, .15)), S(sidep(9), ab(1.7, 2.3), lb(1.7, 2.3)), 1),
         lambda: (S(over(.5, .35), (u < 1.0) | ab(1.35, 1.45), lout(34, 1.2) | lb(1.4, 1.48)), S(diag(.47, .35, .012), ab(1.02, 1.05), lout(42, 1.2) & ~lout(34, 1.2)), S(sidep(20), oa > 138, lb(1.6, 2.3)), 0)),
 'USA': (lambda: (S(sidep(24), (saw(phi, 40, .42) & ab(.95, 1.55)), lout(24) & L_), S(np.zeros((N, N), bool), ab(1.6, 2.3) | (u < .1), saw(th, 36, .4) & R_ & lb(.35, 1.3)), S(dy > .92 * H, T0, lb(1.66, 2.3)), 1),
         lambda: (S(chev(.62, -.3, .06), ab(.75, .95) | ab(1.35, 1.5), lb(.95, 2.3, .22)), S(chev(.5, -.3, .03), ab(1.0, 1.08) | ab(1.55, 1.6), lb(.8, .9, .22)), S(sidep(20), oa > 135, lb(1.68, 2.3)), 1)),
 'CZE': (lambda: (S(np.abs(ang - 92) < 24 + 34 * np.clip(dy / H, 0, 1), (u < .62), lb(-.1, .5, .3)), S(bar(np.abs(ang - 92) - 24 - 34 * np.clip(dy / H, 0, 1), 0, 5), ab(.65, .7), lb(.52, .57, .3)), S(dy < .28 * H, ab(1.3, 2.3), lb(1.25, 2.3, -.1)), 0),
         lambda: (S(over(.4, 1.4), ab(-.1, 1.3) & R_, lout(120) & R_ & (lu < 1.25)), S(diag(.36, 1.4, .02), (ab(1.33, 1.38) & R_) | (aout(12) & L_), (lb(1.25, 1.3) & R_) | (lout(16) & L_)), S(sidep(16), ab(1.6, 2.3), lb(1.45, 2.3)), 0)),
 'EST': (lambda: (S(bar(dy / H, .3, .58), ab(.7, 1.2), lb(.5, 1.05)), S(dy < .3 * H, ab(1.2, 1.6), lb(1.05, 1.45)), S(sidep(8), ab(1.68, 2.3), lb(1.6, 2.3)), 1),
         lambda: (S(over(.3, -.55) & ~over(.62, -.55), ab(.4, .9, .18) , lb(.35, .8, .25)), S(diag(.68, -.55, .025), ab(.96, 1.04, .18) | ab(1.12, 1.15, .18), lb(.86, .94, .25) | lb(1.0, 1.03, .25)), S(sidep(18), ab(1.6, 2.3), lb(1.35, 2.3, .25)), 1)),
 'UKR': (lambda: (S(saw(dy + .35 * ax, .055, .45) & (ax < .05) | yoke(.06, 0), ab(.8, 1.1, .1) | ab(1.2, 1.28, .1), lb(1.2, 1.7, .1)), S(sidep(12), ab(1.6, 1.66), lb(1.74, 1.8, .1)), S(dy < .2 * H, ab(1.72, 2.3), ot > 140), 1),
         lambda: (S(sidep(26), saw(u * .3 + .02 * sla, .062, .45) & (oa < 60), saw(lu * .42 + .03 * slt, .075, .45) & (ot < 48)), S(chev(.75, -.5, .02), ab(1.7, 1.75), lb(1.6, 1.66)), S(yoke(.08, 0), oa > 140, lb(1.7, 2.3) | (ot > 140)), 1)),
}
FONT = next((f for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'] if os.path.exists(f)), None)
def text(code):
    im = Image.new('L', (900, 320)); d = ImageDraw.Draw(im); f = ImageFont.truetype(FONT, 300) if FONT else ImageFont.load_default(); b = d.textbbox((0, 0), code, font=f); d.text((450 - (b[0] + b[2]) / 2, 160 - (b[1] + b[3]) / 2), code, font=f, fill=255); return np.asarray(im) > 127
def on_leg(code):                                                     # nation code along the outside of the left thigh, read from hip to knee
    t = text(code); w, h_ = .17, .06; a = (lu - .28) * np.linalg.norm(J['shinL'] - J['thighL']); b = wrap(th - 90) / 180 * np.pi * .085; X = (a / w * 900).astype(int); Y = ((.5 + b / h_) * 320).astype(int)
    ok = Leg & L_ & (lu < 1) & (X >= 0) & (X < 900) & (Y >= 0) & (Y < 320); return ok & t[np.clip(Y, 0, 319), np.clip(X, 0, 899)]
os.makedirs(OUT + '/suits', exist_ok=True); PX = 1.7 / N; RAD = .022
def sdf(m):
    if not m.any(): return np.zeros((512, 512), 'uint8')
    d = gaussian_filter(np.where(m, distance_transform_edt(m) - .5, .5 - distance_transform_edt(~m)), 2.2) * PX; v = np.clip(.5 + d / (2 * RAD), 0, 1); return np.round(v.reshape(512, N // 512, 512, N // 512).mean((1, 3)) * 255).astype('uint8')
def paint(code):
    fs = D[code]
    out = np.zeros((1536, 1024), 'uint8')
    for c, f in enumerate(fs):
        b, cc, dd, ch = f(); lay = [b, cc, dd]; word = on_leg(code); pad = Leg & L_ & (lu < 1) & (ot < 26) & bar((lu - .28) * np.linalg.norm(J['shinL'] - J['thighL']), -.015, .185)
        lay[ch] = (lay[ch] & ~pad) | word                               # letters replace the pattern of their own colour and stay above the others
        for i in range(ch + 1, 3): lay[i] = lay[i] & ~word
        for i, m in enumerate(lay): out[i * 512:(i + 1) * 512, c * 512:(c + 1) * 512] = sdf(m)
    p = f'{OUT}/suits/{code}.webp'; Image.fromarray(out).save(p, quality=100, method=6); return os.path.getsize(p)
with Pool(4) as pool: size = sum(pool.imap_unordered(paint, D))
print(len(D), 'nations', size // 1024, 'KB'); Image.open(OUT + '/textures/suit_0.webp').split()[2].resize((512, 512), Image.LANCZOS).save(OUT + '/textures/suit_shade.webp', quality=80)
