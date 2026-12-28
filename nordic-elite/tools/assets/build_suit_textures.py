"""Paints head albedo, race suit masks and cloth normals in the body UV layout. Usage: build_suit_textures.py <makehuman/data> <out>"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
sys.path.insert(0, os.path.dirname(__file__))
import pygltf_read as R
OUT = sys.argv[1]
N = 1024
rig = json.load(open(OUT + '/models/athlete_rig.json'))['m']['joints']
M = R.load(OUT + '/models/athlete_m.glb')

def raster(mesh, n):
    p, uv, idx = mesh['POSITION'], mesh['TEXCOORD_0'], mesh['indices']; pos = np.zeros((n, n, 3)); nor = np.zeros((n, n, 3)); hit = np.zeros((n, n), bool); q = np.c_[uv[:, 0] * n, (1 - uv[:, 1]) * n] - .5
    for t in idx:
        a, b, c = q[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, n), min(y1, n); det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(det) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / det; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / det; l2 = 1 - l0 - l1
        k = (l0 > -.04) & (l1 > -.04) & (l2 > -.04); yy, xx = Y[k], X[k]; w = np.stack([l0[k], l1[k], l2[k]], 1); pos[yy, xx] = w @ p[t]; nor[yy, xx] = w @ mesh['NORMAL'][t]; hit[yy, xx] = True
    i = distance_transform_edt(~hit, return_distances=False, return_indices=True); return pos[i[0], i[1]], nor[i[0], i[1]], hit
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
line = lambda d, w, s=.0025: 1 - sm(w - s, w + s, np.abs(d))
rng = np.random.default_rng(3)
def noise(shape, s):
    v = gaussian_filter(rng.normal(size=shape), s, mode='wrap'); return v / v.std()

# ---------------------------------------------------------------- suit
P, Nn, hit = raster(M['suit'], N); x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x)
J = {k: np.array(v) for k, v in rig.items()}
def seg(a, b, axs=x):
    A, B_ = J[a].copy(), J[b].copy(); A[0], B_[0] = abs(A[0]), abs(B_[0]); d = B_ - A; q = np.stack([ax, y, z], -1) - A; t = (q @ d) / (d @ d); r = q - t[..., None] * d; return t, r, np.linalg.norm(r, axis=-1)
ta, ra, da = seg('armL', 'foreL'); tf, rf, df = seg('foreL', 'handL'); tt, rt, dt_ = seg('thighL', 'shinL'); ts, rs, ds = seg('shinL', 'footL')
arm = (ax > J['armL'][0] + .01) & (y > J['handL'][1] - .1) & (np.minimum(da, df) < .12) & (ta > .05); leg = y < J['thighL'][1] - .02
hip, che, nek = J['hips'][1], J['chest'][1], J['neck'][1]
ang = np.degrees(np.arctan2(ax, z - J['chest'][2])); outer_leg = np.degrees(np.arctan2(np.where(y > J['shinL'][1], rt[..., 0], rs[..., 0]), np.where(y > J['shinL'][1], rt[..., 2], rs[..., 2])))
designs = []
# A: side panels, shoulder yoke, slim piping
sec = np.zeros((N, N)); acc = np.zeros((N, N)); side = 1 - sm(24, 27, np.abs(ang - 92)); body = ~arm & ~leg
sec = np.maximum(sec, side * body); legside = 1 - sm(30, 34, np.abs(outer_leg - 88)); sec = np.maximum(sec, legside * leg)
yoke = sm(-.004, .004, y - (nek - .115 + .34 * ax)); sec = np.maximum(sec, yoke * body); sec = np.where(arm, sm(.62, .64, ta) * (1 - sm(.0, .02, tf)) + sm(.35, .37, tf), sec)
acc = np.maximum(acc, line(y - (nek - .135 + .34 * ax), .009) * body); acc = np.maximum(acc, line(np.abs(ang - 92) - 28, 1.6, .5) * body); acc = np.maximum(acc, line(np.abs(outer_leg - 88) - 35, 1.8, .6) * leg); designs.append((sec, acc))
# B: dark legs from the knee, rising chevrons
sec = np.zeros((N, N)); k = J['shinL'][1]; sec = np.where(leg, 1 - sm(-.006, .006, y - (k + .12 + .5 * (rt[..., 0]))), sec); ch = y - (che + .02 - .45 * ax); sec = np.where(body, sm(0, .006, ch) * (1 - sm(.1, .106, ch)) + sm(.15, .156, ch) * (1 - sm(.19, .196, ch)), sec); sec = np.where(arm, 1 - sm(.4, .42, ta), sec); acc = np.where(body, sm(.108, .112, ch) * (1 - sm(.132, .137, ch)), 0) + np.where(leg, line(y - (k + .142 + .5 * rt[..., 0]), .009), 0) + np.where(arm, line(ta - .47, .03, .01) + line(tf - .7, .05, .01), 0); designs.append((sec, np.clip(acc, 0, 1)))
# C: diagonal slash across the torso, asymmetric legs
sl = (y - (hip + .28)) * .78 - x * .62; sec = np.where(~arm & ~leg, sm(0, .005, sl), 0) + np.where(leg, np.where(x > 0, 1 - sm(0, .008, y - (k + .2)), sm(24, 27, 60 - np.abs(outer_leg - 90))), 0) + np.where(arm, np.where(x > 0, 1.0, sm(.5, .52, ta)), 0); acc = np.where(~arm & ~leg, line(sl + .022, .010) + line(sl + .05, .004), 0) + np.where(leg & (x > 0), line(y - (k + .222), .010), 0) + np.where(arm, line(tf - .55, .04, .01), 0); designs.append((np.clip(sec, 0, 1), np.clip(acc, 0, 1)))
# seams and folds -> height
seams = line(np.abs(ang - 92) - 24, 1.0, .4) * body + line(y - (hip + .06), .003, .001) * body + line(ta - .02, .015, .005) * arm + line(np.where(x == 0, 1, x), .0025, .001) * body * (z > J['chest'][2]) * (y > hip + .02)
def folds(c, span, dirn, n, amp): 
    d = np.linalg.norm(np.stack([ax, y, z], -1) - c, axis=-1); return amp * np.exp(-(d / span) ** 2) * np.sin(dirn * n + 2.2 * w1 + 1.2 * w2)
w1, w2 = noise((N, N), 30), noise((N, N), 12); h = np.zeros((N, N)); jl = lambda b: np.array([abs(J[b][0]), J[b][1], J[b][2]])
h += folds(jl('shinL') + [0, .02, -.04], .1, y * 210, 1, 1.0) + folds(jl('foreL'), .08, (ta * .28) * 260, 1, .9) + folds(jl('thighL') + [0, .02, .06], .11, (y * .8 + ax * .8) * 170, 1, .9) + folds(jl('armL') + [-.02, -.05, 0], .09, (y - ax) * 170, 1, .8) + folds(np.array([0, hip + .12, .05]), .13, y * 120, 1, .5) + folds(jl('footL') + [0, .12, 0], .08, y * 240, 1, .7)
h += .22 * noise((N, N), 9) + .3 * noise((N, N), 22); h = gaussian_filter(h, 1.6) * 1.0 - seams * .9
px = 1.7 / N; gy, gx = np.gradient(gaussian_filter(h, .7) * .0021); nx, ny = -gx / px, gy / px; nn = np.sqrt(nx ** 2 + ny ** 2 + 1); nm = np.stack([nx / nn, ny / nn, 1 / nn], -1)
Image.fromarray(((nm * .5 + .5) * 255).round().astype('uint8')).save(OUT + '/textures/suit_normal.webp', quality=92)
shade = np.clip(1 - .5 * np.clip(-(h - gaussian_filter(h, 8)), 0, 1.4) - seams * .35, .35, 1)
for i, (s, a) in enumerate(designs): Image.fromarray((np.stack([np.clip(s, 0, 1), np.clip(a, 0, 1), shade], -1) * 255).astype('uint8')).save(f'{OUT}/textures/suit_{i}.webp', quality=90)

# ---------------------------------------------------------------- head: multiplier on the skin tone (0.5 = neutral), alpha free
H = 1024; P, Nn, hit = raster(M['head'], H); X, Y, Z = P[..., 0], P[..., 1], P[..., 2]; u, v = np.meshgrid((np.arange(H) + .5) / H, 1 - (np.arange(H) + .5) / H)
ell = lambda cu, cv, ru, rv: np.sqrt(((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2)
def blob(c, r): return np.exp(-(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2))
eyeL = J['head'] * 0 + np.array([.031, 0, 0]);
hp = M['head']['POSITION']; mid = M['head']['_MATID'].ravel(); eyes = hp[mid == 12]; ex, ey, ez = np.abs(eyes[:, 0]).mean(), eyes[:, 1].mean(), eyes[:, 2].max()
nose = hp[(mid == 0) & (np.abs(hp[:, 0]) < .012)]; tip = nose[nose[:, 2].argmax()]; print('eye', ex, ey, ez, 'nose', tip)
col = np.ones((H, H, 3)) * .5; aX = np.abs(X)
def tint(mask, rgb): 
    global col; col = col * (1 + mask[..., None] * (np.array(rgb) - 1))
sidm = lambda f: f(aX)
tint(np.exp(-(((aX - .042) / .026) ** 2 + ((Y - (tip[1] + .004)) / .022) ** 2)) * (Z > ez - .05), (1.16, .86, .82))           # cold cheeks
tint(np.exp(-(((X) / .014) ** 2 + ((Y - tip[1]) / .016) ** 2 + ((Z - tip[2]) / .02) ** 2)), (1.18, .84, .8))                    # nose
ears = np.exp(-(((aX - .078) / .012) ** 2)) * (np.abs(Y - tip[1] - .01) < .045); tint(gaussian_filter(ears, 3), (1.14, .82, .78))
lip = np.clip(1.25 - ell(.9085, .4845, .0165, .030), 0, 1); lip = sm(.12, .45, lip); tint(lip, (1.0, .66, .64)); tint(np.exp(-((u - .9085) / .0022) ** 2) * (np.abs(v - .4845) < .025), (.6, .5, .5))
sock = np.exp(-(((aX - ex) / .02) ** 2 + ((Y - ey) / .012) ** 2)) * (Z > ez - .03); tint(sock, (.86, .78, .8)); tint(np.exp(-(((aX - ex) / .017) ** 2 + ((Y - ey) / .0042) ** 2)) * (Z > ez - .03), (.62, .52, .52))
brow_y = ey + .0178 + .0062 * np.sin(np.clip((aX - .012) / .042, 0, 1) * np.pi * .78) - .10 * np.clip(aX - .044, 0, 1); brow = np.exp(-(((Y - brow_y) / (.0042 - .035 * np.clip(aX - .02, 0, .05))) ** 2)) * sm(.010, .016, aX) * (1 - sm(.048, .056, aX)) * (Z > ez - .035)
brow *= np.clip(.72 + .35 * noise((H, H), (1.6, .7)), 0, 1); 
stub = sm(.0, .02, tip[1] - .012 - Y) * (1 - sm(-.002, .02, (tip[1] - .085) - Y)) * (Z > -.02) * (1 - lip); stub = gaussian_filter(stub, 8)
col *= (1 + .035 * noise((H, H), 14) + .03 * noise((H, H), 3) + .02 * rng.normal(size=(H, H)))[..., None]; col[..., 1:] *= (1 - .03 * np.clip(noise((H, H), 22), -1, 2))[..., None]
Image.fromarray((np.clip(col, 0, 1) * 255).astype('uint8')).save(OUT + '/textures/head_albedo.webp', quality=88)
hh = -.35 * np.clip(noise((H, H), 1.0), -.5, 2) * .5 - .3 * noise((H, H), 2.5) * .3
Image.fromarray((np.stack([np.clip(brow, 0, 1), np.clip(stub, 0, 1), np.clip(.5 + hh * .25, 0, 1)], -1) * 255).astype('uint8')).save(OUT + '/textures/head_mask.webp', quality=88)
for f in sorted(os.listdir(OUT + '/textures')): print(f, os.path.getsize(OUT + '/textures/' + f) // 1024, 'KB')
