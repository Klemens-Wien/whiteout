"""Skin of the faces: tone, pores, lips, brows drawn hair by hair, scalp and beard shadow. Run after build_athletes.py and build_suit_textures.py.
Usage: build_head_textures.py <public/assets>   Output: textures/head_albedo.webp (0.5 = the athlete's skin tone), head_mask.webp (R hair colour, G beard, B stubble), head_normal.webp"""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pygltf_read as R
from hair import hairline
from headuv import unpack
OUT = sys.argv[1]; H = 1024; rng = np.random.default_rng(12)
rig = json.load(open(OUT + '/models/athlete_rig.json'))['m']; M = R.load(OUT + '/models/athlete_m.glb')['head']; C = np.array(rig['skull'])
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(s):
    v = gaussian_filter(rng.normal(size=(H, H)), s, mode='wrap'); return v / v.std()

def raster(p, uv, idx):
    pos = np.zeros((H, H, p.shape[1])); hit = np.zeros((H, H), bool); q = np.c_[uv[:, 0] * H, (1 - uv[:, 1]) * H] - .5
    for t in idx:
        a, b, c = q[t]; det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2; x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, H), min(y1, H)
        if abs(det) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / det; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / det; l2 = 1 - l0 - l1; k = (l0 > -.04) & (l1 > -.04) & (l2 > -.04); pos[Y[k], X[k]] = np.stack([l0[k], l1[k], l2[k]], 1) @ p[t]; hit[Y[k], X[k]] = True
    i = distance_transform_edt(~hit, return_distances=False, return_indices=True); return pos[i[0], i[1]], hit

p, mid, uv, idx = M['POSITION'].astype(float), M['_MATID'].ravel().astype(int), M['TEXCOORD_0'], M['indices']; skin = idx[(mid[idx] == 0).all(1)]
pos, hit = raster(np.c_[p, M['NORMAL']], uv, skin); X, Y, Z, NZ = pos[..., 0], pos[..., 1], pos[..., 2], pos[..., 5]; aX = np.abs(X); u, v = np.meshgrid((np.arange(H) + .5) / H, 1 - (np.arange(H) + .5) / H); u, v = unpack(u, v); inner = ((u < .72) & (np.abs(v - .4835) > .30)) | ~hit
eyes = p[(mid >= 10) & (mid <= 12)]; ex, ey, ez = np.abs(eyes[:, 0]).mean(), (eyes[:, 1].max() + eyes[:, 1].min()) / 2, eyes[:, 2].max(); nose = p[(mid == 0) & (np.abs(p[:, 0]) < .012)]; tip = nose[nose[:, 2].argmax()]; face = sm(ez - .07, ez - .045, Z); front = sm(ez - .035, ez - .015, Z); print('eye', ex.round(4), ey.round(4), ez.round(4), 'nose', tip.round(4))
g = lambda x0, y0, rx, ry: np.exp(-(((aX - x0) / rx) ** 2 + ((Y - y0) / ry) ** 2))
ell = np.sqrt(((u - .9085) / .0165) ** 2 + ((v - .4845) / .030) ** 2); lip = sm(.10, .38, np.clip(1.25 - ell, 0, 1)); gap = np.exp(-((u - .9085) / .0016) ** 2) * (np.abs(v - .4845) < .026)
col = np.ones((H, H, 3)) * .5
def tint(mask, rgb):
    global col; col = col * (1 + np.clip(mask, 0, 1)[..., None] * (np.array(rgb) - 1))
n1, n2, n3 = noise(60), noise(18), noise(3)
tint(g(.040, tip[1] + .006, .024, .024) * front * (.8 + .25 * n2), (1.13, .80, .76)); tint(g(0, tip[1] + .001, .013, .013) * front, (1.14, .78, .74)); tint(g(0, tip[1] - .098, .018, .014) * front, (1.05, .90, .88)); tint(sm(.070, .080, aX) * (np.abs(Y - tip[1] - .012) < .045), (1.13, .76, .72))
tint(g(ex - .002, ey - .0135, .017, .0055) * front, (.90, .80, .86)); tint(g(ex, ey + .010, .019, .0050) * front, (.88, .76, .76)); tint(np.exp(-((Y - (ey + .0098 - .9 * (aX - ex) ** 2 * 12)) / .0011) ** 2) * (np.abs(aX - ex) < .017) * front, (.62, .52, .52)); tint(np.exp(-((Y - (ey - .0072 + (aX - ex) ** 2 * 9)) / .0011) ** 2) * (np.abs(aX - ex) < .015) * front, (.86, .66, .66)); tint(g(ex - .0165, ey - .001, .0035, .0035) * front, (1.05, .62, .62))
tint(g(.0085, tip[1] - .0075, .0045, .0030) * front * sm(.5, -.1, NZ), (.30, .22, .22)); tint(g(.0165, tip[1] - .002, .003, .008) * front, (.90, .76, .74)); fold = np.exp(-((aX - (.020 + (tip[1] - Y) * .42)) / .0024) ** 2) * sm(tip[1] + .004, tip[1] - .010, Y) * sm(tip[1] - .044, tip[1] - .030, Y); tint(fold * front, (.92, .83, .81))
tint(lip, (.98, .60, .58)); tint(lip * sm(.0, .9, n3 * .3 + .4), (.94, .92, .92)); tint(gap, (.40, .28, .28)); tint(g(0, tip[1] - .060, .017, .0035) * front, (.86, .78, .77)); tint(g(0, tip[1] + .075, .045, .030) * front, (1.0, 1.03, .97))
col *= (1 + .028 * n1 + .026 * n2 + .030 * n3 + .018 * rng.normal(size=(H, H)))[..., None]; col[..., 1:] *= (1 - .035 * np.clip(n1, -1, 2) - .03 * np.clip(noise(3.2), 0, 3))[..., None]
spots = (gaussian_filter((rng.random((H, H)) > .99975).astype(float), 1.8) * 16).clip(0, 1) * face; tint(spots * .55, (.70, .52, .44))

a, e = np.arctan2(X - C[0], Z - C[2]), np.arcsin(np.clip((Y - C[1]) / np.maximum(np.linalg.norm(pos[..., :3] - C, axis=-1), 1e-4), -1, 1)); ear = (aX > .066) & (np.abs(Y - tip[1] - .010) < .040) & (np.abs(a) > 1.25) & (np.abs(a) < 2.05)
streak = gaussian_filter(rng.normal(size=(H, H)), (1.0, 5.0)); streak /= streak.std(); scalp = sm(-.05, .09, e - hairline(a) - .004 + .010 * noise(3) + .05 * streak) * (~ear); scalp = gaussian_filter(scalp, .8) * np.clip(.84 + .16 * streak, .45, 1)
S = 4; px = Image.new('L', (H * S, H * S), 0); dr = ImageDraw.Draw(px); by = lambda x: ey + .0195 + .0058 * np.sin(np.clip((x - .012) / .042, 0, 1) * np.pi * .8) - .12 * np.clip(x - .046, 0, 1)
gu = np.gradient(X, axis=1), np.gradient(X, axis=0), np.gradient(Y, axis=1), np.gradient(Y, axis=0)
for s in (-1, 1):
    thick = .0052 - .045 * np.clip(aX - .024, 0, .06); band = (np.abs(Y - by(aX)) < thick) & (aX > .0125) & (aX < .057) & (np.sign(X) == s) & (Z > ez - .035) & hit; ys, xs = np.nonzero(band); pick = rng.choice(len(ys), min(len(ys), 460), replace=False)
    for y, x in zip(ys[pick], xs[pick]):
        q = np.clip((aX[y, x] - .012) / .040, 0, 1); up = (1 - q) * 1.15 - .18 + (.35 if Y[y, x] < by(aX[y, x]) else -.35); d = np.array([s * np.cos(up), np.sin(up)]) * rng.uniform(.0045, .0085); J = np.array([[gu[0][y, x], gu[1][y, x]], [gu[2][y, x], gu[3][y, x]]])
        if abs(np.linalg.det(J)) < 1e-12: continue
        k = np.linalg.solve(J, d)
        if np.hypot(*k) < 90: dr.line([x * S, y * S, (x + k[0]) * S, (y + k[1]) * S], fill=int(rng.uniform(140, 255)), width=int(rng.choice([5, 7, 9])))
brow = np.asarray(px.resize((H, H), Image.LANCZOS)).astype(float) / 255; brow = np.clip(brow * 1.15 + .25 * gaussian_filter(brow, 3), 0, 1); print('brow', (brow > .4).sum())
beard = sm(.0, .018, tip[1] - .010 - Y + .10 * np.clip(aX - .035, 0, 1)) * (1 - sm(0, .022, (tip[1] - .100) - Y)) * sm(-.035, -.005, Z - C[2]) * (1 - lip) * (1 - g(.022, tip[1] - .030, .006, .012) * .7); beard = gaussian_filter(np.maximum(beard, sm(.058, .066, aX) * (Y < ey) * (Y > tip[1] - .05) * (np.abs(a) < 1.36) * (Z > C[2]) * (~ear)), 5)
dots = gaussian_filter((rng.random((H, H)) > .86).astype(float), .8); dots = (dots - dots.min()) / np.ptp(dots)
q8 = lambda x: Image.fromarray((np.clip(x, 0, 1) * 255).round().astype('uint8')); q8(col).save(OUT + '/textures/head_albedo.webp', quality=90, method=6); q8(np.stack([np.maximum(brow, scalp), beard, dots], -1)).save(OUT + '/textures/head_mask.webp', quality=90, method=6)

mx, my = (np.maximum(gaussian_filter(np.sqrt(sum(np.gradient(q, axis=k) ** 2 for q in (X, Y, Z))), 2), .00012) for k in (1, 0)); metre = np.median(mx[(front > .5) & hit]); pores = np.clip(noise(1.7), -.2, 3) - .2; where = np.clip(g(.030, tip[1] + .008, .030, .030) + g(0, tip[1] + .010, .016, .030) + .45 * g(0, tip[1] + .085, .05, .03) + .35, 0, 1) * face
h = -pores * .000055 * where + .00006 * noise(5) + .00018 * gaussian_filter(brow, .7) + .00013 * scalp * streak + .00007 * beard * dots - .00042 * gaussian_filter(gap, 1.0) - .00016 * fold * front; h += lip * (.00012 * np.sin(v * 1900 + 2.5 * noise(6)) * .6 + .00018); h -= .00007 * np.exp(-((((Y - ey - .060) / .009) % 1.0 - .5) / .12) ** 2) * (np.abs(Y - ey - .062) < .017) * (aX < .034) * front; h -= .00012 * np.exp(-((aX - .0085 - (Y - ey - .018) * .12) / .0011) ** 2) * (np.abs(Y - ey - .016) < .010) * front
gy, gx = np.gradient(h); nx, ny = np.clip(-gx / mx, -1.2, 1.2), np.clip(gy / my, -1.2, 1.2); nn = np.sqrt(nx ** 2 + ny ** 2 + 1); q8(np.stack([nx / nn * .5 + .5, ny / nn * .5 + .5, 1 / nn * .5 + .5], -1)).save(OUT + '/textures/head_normal.webp', quality=88, method=6); print('texel mm', metre * 1000, 'tilt', np.hypot(nx, ny)[hit].mean())
