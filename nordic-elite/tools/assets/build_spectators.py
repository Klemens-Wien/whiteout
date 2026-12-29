"""Spectators in winter clothes, twelve characters at rest. The game bends them with a skeleton (src/render/world/crowdMoves.ts) and photographs them for the far rows.
Usage: build_spectators.py <public/assets>
_AREA = jacket, trousers, hat, brightness. _KIND = blush, white, hair, sex. _BONE = first bone, second bone, weight of the first, openness to the sky. _FACE = way to the open smile, seam coordinate."""
import sys, os, json, math
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pygltf_read as R
from glb import Glb

OUT = sys.argv[1]
RIG = json.load(open(OUT + '/models/athlete_rig.json')); SRC = {g: R.load(f'{OUT}/models/athlete_{g}.glb') for g in 'mw'}
BONES = ['hips', 'spine', 'spine2', 'chest', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot')]
SMILE, OPEN = 9, 10
SKIN, GLOVE, SHOE, SOLE, EYE, IRIS, PUPIL = 0, 2, 3, 4, 10, 11, 12
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
one = lambda b, n=1: np.tile(np.eye(len(BONES))[BONES.index(b)], (n, 1))
def two(a, b, k): return one(a) * (1 - k[:, None]) + one(b) * k[:, None]

PEOPLE = [
    dict(sex='m', face={0: .9}, build=.4, tail=.10, thick=.034, quilt=.105, hat='bobble', neck='scarf'),
    dict(sex='w', face={1: .8}, build=.2, tail=.08, thick=.034, quilt=.085, hat='bobble', neck='collar', hair='long'),
    dict(sex='m', face={2: .9}, build=.7, tail=.22, thick=.028, quilt=0, hat='hood', neck='collar', beard=.75),
    dict(sex='w', face={3: .9}, build=.3, tail=.40, thick=.032, quilt=.095, hat='beanie', neck='scarf', hair='long'),
    dict(sex='m', face={4: .9}, build=.2, tail=.12, thick=.020, quilt=0, hat='cap', neck='collar', beard=.35, shade=True),
    dict(sex='w', face={5: .8}, build=.6, tail=.12, thick=.024, quilt=0, hat='band', neck='scarf', hair='tail'),
    dict(sex='m', face={6: .9}, build=1.3, tail=.14, thick=.036, quilt=.12, hat='flaps', neck='scarf'),
    dict(sex='m', face={7: .9}, build=.9, tail=.20, thick=.024, quilt=0, hat='beanie', neck='scarf', glasses=True, beard=.9),
    dict(sex='w', face={6: .7}, build=.1, tail=.07, thick=.020, quilt=0, hat='beanie', neck='collar', hair='long', shade=True),
    dict(sex='m', face={1: .6, 4: .5}, build=.5, tail=.09, thick=.032, quilt=.075, hat='band', neck='collar', beard=.55),
    dict(sex='w', face={7: .4}, build=1.0, tail=.13, thick=.034, quilt=.07, hat='bobble', neck='scarf', head=1.24),
    dict(sex='w', face={2: .8}, build=.9, tail=.30, thick=.036, quilt=.11, hat='hood', neck='collar', glasses=True),
]

def weights(m):
    w = np.zeros((len(m['POSITION']), len(BONES)))
    for k in range(4): np.add.at(w, (np.arange(len(w)), m['JOINTS_0'][:, k].astype(int)), m['WEIGHTS_0'][:, k])
    return w
def welded(p): return np.unique(np.round(p * 5000).astype(int), axis=0, return_inverse=True)[1].reshape(-1)
def normals(p, idx):
    w = welded(p); f = np.cross(p[idx[:, 1]] - p[idx[:, 0]], p[idx[:, 2]] - p[idx[:, 0]]); n = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(n, w[idx[:, k]], f)
    return unit(n[w])
def smooth(p, idx, turns, much, mask):
    w = welded(p); m = w.max() + 1; q = np.zeros((m, 3)); q[w] = p; k = np.zeros((m, 1)); k[w, 0] = mask
    e = np.unique(np.sort(w[np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]])], 1), axis=0); e = e[e[:, 0] != e[:, 1]]; deg = np.maximum(np.bincount(e.ravel(), minlength=m), 1)[:, None]
    for _ in range(turns):
        s = np.zeros((m, 3)); np.add.at(s, e[:, 0], q[e[:, 1]]); np.add.at(s, e[:, 1], q[e[:, 0]]); q += much * k * (s / deg - q)
    return q[w]
def grid(rows, cols, closed):
    n = cols if closed else cols - 1
    return np.array([t for r in range(rows - 1) for c in range(n) for a, b, e, f in [(r * cols + c, r * cols + (c + 1) % cols, (r + 1) * cols + c, (r + 1) * cols + (c + 1) % cols)] for t in ((a, b, f), (a, f, e))])
def frame(d, up=(0, 0, 1.0)): d = unit(np.array(d, float)); u = unit(np.cross(d, up)); return d, u, np.cross(d, u)
def rings(centres, sides, ups, radii, cols):
    a = np.arange(cols) / cols * math.tau
    return np.concatenate([c + np.cos(a)[:, None] * u * r[0] + np.sin(a)[:, None] * v * r[1] for c, u, v, r in zip(centres, sides, ups, radii)]), grid(len(centres), cols, True)

def thin(P, I, most, warp=None):
    """Fewer triangles. `warp` blows up what matters so that it keeps more of them. -> vertices, triangles, index of the old vertex"""
    import bpy
    Q = P if warp is None else warp; me = bpy.data.meshes.new('d'); me.from_pydata(Q.tolist(), [], I.tolist()); ob = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(ob)
    w = ob.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-4; m = ob.modifiers.new('m', 'DECIMATE'); m.ratio = min(1, most / len(I)); m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); co = np.zeros(len(ev.vertices) * 3, 'f'); ev.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float); li = np.zeros(len(ev.loops), 'i'); ev.loops.foreach_get('vertex_index', li)
    bpy.data.objects.remove(ob); k = cKDTree(Q).query(co)[1]; return (co if warp is None else P[k]), li.reshape(-1, 3), k

class Body:
    def __init__(self, tag=0): self.parts = []; self.tag = tag
    def add(self, p, idx, w, area, kind=(0, 0, 0), face=None, seam=0, most=None, warp=None):
        n = len(p); area, kind = (np.broadcast_to(np.array(a, float), (n, len(a))) if np.ndim(a) == 1 else a for a in (area, kind)); face = np.zeros((n, 3)) if face is None else face; late, seam = (seam if callable(seam) else None), np.broadcast_to(np.array(0 if callable(seam) else seam, float), n); w = np.broadcast_to(w, (n, len(BONES)))
        u, idx = np.unique(idx, return_inverse=True); idx = idx.reshape(-1, 3); p, w, area, kind, face, seam = p[u], w[u], area[u], kind[u], face[u], seam[u]
        if most and most < len(idx): q, idx, k = thin(p, idx, most, None if warp is None else warp[u]); p, w, area, kind, face, seam = q, w[k], area[k], kind[k], face[k], seam[k]
        self.parts.append((p, idx, w, area, kind, face, late(p) if late else seam))
    def done(self):
        o = np.cumsum([0] + [len(p[0]) for p in self.parts]); return [np.concatenate([p[0] for p in self.parts]), np.concatenate([p[1] + k for p, k in zip(self.parts, o)])] + [np.concatenate([p[i] for p in self.parts]) for i in range(2, 7)]

def torso_box(p, idx, w, J, sex, hy):
    """The body under a thick jacket: no waist, no muscles, a rounded box."""
    armw = w[:, [BONES.index(k + s) for s in 'LR' for k in ('arm', 'fore', 'hand', 'clav')]].sum(1); torso = np.clip(1 - armw, 0, 1); y = p[:, 1]; top = J['chest'][1]
    q = smooth(p, idx, 40, .55, torso * sm(hy - .1, hy, y)); q = smooth(q, idx, 6, .5, np.ones(len(p))); cz = J['spine2'][2] + .012; a = np.arctan2(q[:, 0], q[:, 2] - cz); r = np.hypot(q[:, 0], q[:, 2] - cz)
    wide, deep = (.182, .128) if sex == 'm' else (.168, .124); box = ((np.abs(np.sin(a)) / wide) ** 2.6 + (np.abs(np.cos(a)) / deep) ** 2.6) ** (-1 / 2.6)
    much = sm(.75, .98, torso) * sm(hy - .12, hy - .02, y) * (1 - sm(top + .10, top + .24, y)) * (np.maximum(r, box) * .8 + box * .2 - r) / np.maximum(r, 1e-3)
    q[:, 0] += q[:, 0] * much; q[:, 2] += (q[:, 2] - cz) * much; q = smooth(q, idx, 5, .5, torso); return smooth(q, idx, 45, .5, torso * np.exp(-((y - top - .10) / .11) ** 2) * (np.abs(p[:, 0]) < .15)), armw

def coat(B, o, J, i):
    m = SRC[o['sex']]['suit']; idx, w = m['indices'], weights(m); p = m['POSITION'].astype(float) + m['TARGETS'][1] * o['build']; y = p[:, 1]; hy = J['hips'][1] - .05; q, armw = torso_box(p, idx, w, J, o['sex'], hy); n = normals(q, idx); along = np.zeros(len(p)); arm = armw > .5
    for s in 'LR': along += np.where(np.sign(p[:, 0]) == np.sign(J['arm' + s][0]), (p - J['arm' + s]) @ unit(J['hand' + s] - J['arm' + s]), 0) * arm
    mixed = sm(.3, .7, armw); c = y * (1 - mixed) + (J['armL'][1] - along) * mixed; quilt = o['quilt']; puff = np.abs(np.sin(c / quilt * math.pi)) ** .55 if quilt else .5 + .25 * np.sin(c * 47 + 3 * np.sin(p[:, 0] * 23) + i) * np.sin(p[:, 2] * 31 + i)
    reach = np.linalg.norm(J['handL'] - J['armL']); cuff = np.clip((reach - along) / .05, .25, 1); t = o['thick'] * (.6 + .4 * puff) * np.where(arm, .74 * cuff, 1) * (1 - .6 * sm(J['neck'][1] - .05, J['neck'][1], y))
    belly = .03 * o['build'] * np.exp(-((y - J['spine'][1]) / .12) ** 2) * np.clip(n[:, 2], 0, 1); jac = q + n * (t + belly)[:, None]; low = (armw < .45) & (jac[:, 1] < hy); jac[low, 1] = hy
    keep = (armw[idx].mean(1) > .45) | (y[idx].max(1) > hy); yoke = ((y > J['chest'][1] + .10) | (arm & (along < .12))) & (i % 3 == 0); shade = np.where(quilt > 0, .85 + .15 * puff, .97)
    seam = c / quilt if quilt else np.zeros(len(p)); B.add(jac, idx[keep], w, np.stack([np.where(yoke, .35, 1), 0 * y, np.where(yoke, .65, 0), shade], 1), seam=seam, most=900)
    ring = jac[(armw < .3) & ~low & (jac[:, 1] > hy + .004) & (jac[:, 1] < hy + .07)]; skirt(B, o, ring, hy, J); zipper(B, J, hy, o['tail'])
    leg = q + n * (.021 - .018 * sm(hy - .07, hy - .015, y) + .004 * np.sin(y * 58 + 2.4 * np.sin(p[:, 0] * 46 + i) + 1.7 * np.sin(p[:, 2] * 39)) + .010 * (1 - sm(J['footL'][1] + .08, J['footL'][1] + .22, y)))[:, None]
    B.add(leg, idx[(y[idx].min(1) < hy - o['tail'] + .05) & (armw[idx].mean(1) < .3)], w, np.stack([0 * y, 0 * y + 1, 0 * y, .95 - .2 * sm(hy - .06, hy + .02, y)], 1), most=380)

def skirt(B, o, ring, hy, J):
    """The part of the jacket below the hips, one piece around both legs, turned in at the hem."""
    cols, cz = 26, ring[:, 2].mean(); a = np.arange(cols) / cols * math.tau; at = np.arctan2(ring[:, 0], ring[:, 2] - cz); r = np.hypot(ring[:, 0], ring[:, 2] - cz)
    rad = np.array([r[np.abs(np.angle(np.exp(1j * (at - x)))) < .28].mean() for x in a]); rad = (np.roll(rad, 1) + rad * 2 + np.roll(rad, -1)) / 4; n = max(4, round(o['tail'] / .05) + 1); pitch = o['quilt'] or 1; P, W, S, L = [], [], [], []
    for k in range(n + 1):
        f = min(k / (n - 1), 1); y = hy + .034 - (o['tail'] + .034) * f + (.02 if k == n else 0); g = ((.955 if k == 0 else 1.0) + (.06 + .22 * max(0, o['tail'] - .15)) * f ** .8 + (.05 * abs(math.sin((y / pitch) * math.pi)) ** .55 if o['quilt'] else 0)) * (.62 if k == n else 1)
        P.append(np.stack([np.sin(a) * rad * g, 0 * a + y, cz + np.cos(a) * rad * g], 1)); side = np.clip(np.sin(a) * 2, -1, 1); down = .55 * f * min(1, o['tail'] / .2)
        W.append(one('hips', cols) * (1 - down) + down * (one('thighL', cols) * (.5 + .5 * side)[:, None] + one('thighR', cols) * (.5 - .5 * side)[:, None])); S.append(0 * a + (y / pitch if o['quilt'] else 0)); L.append(np.full(cols, .47 if k == n else .94))
    n0 = cols * (n + 1); z = np.zeros(n0); B.add(np.concatenate(P), grid(n + 1, cols, True)[:, ::-1], np.concatenate(W), np.stack([z + 1, z, z, np.concatenate(L)], 1), seam=np.concatenate(S))

def zipper(B, J, hy, tail):
    """A thin dark line down the front that lies on whatever the jacket became."""
    P = np.concatenate([q[0] for q in B.parts]); front = P[(np.abs(P[:, 0]) < .06) & (P[:, 2] > J['spine2'][2])]; y = np.linspace(J['neck'][1] - .05, hy - tail + .005, 12); z = np.array([front[np.argsort(np.abs(front[:, 1] - k) + np.abs(front[:, 0]) * .5)[:3]][:, 2].max() for k in y]) + .004; z = np.maximum(z, (np.roll(z, 1) + np.roll(z, -1)) / 2 * (np.arange(12) % 11 > 0))
    Q = np.concatenate([np.stack([np.full(12, x), y, z], 1) for x in (-.0055, .0055)]); k = np.tile(sm(hy + .05, J['chest'][1], y), 2); B.add(Q, grid(2, 12, False), two('hips', 'chest', k), (.25, 0, 0, .35), (0, .2, 0))

def shoes(B, o, i):
    """Winter boots: a shaft around the ankle and a foot with a thick sole."""
    J = RIG[o['sex']]['joints']; k = 1 if o['sex'] == 'm' else .9; cols = 12; a = np.arange(cols) / cols * math.tau
    leather = (((0, .1, 0, .30), (0, .1, .5)), ((0, .7, 0, .5), (0, .1, 0)), ((0, 0, .3, .24), (0, .5, 0)))[i % 3]
    for s in 'LR':
        c = np.array(J['foot' + s]) * [1, 0, 1]; g = 1 if s == 'L' else -1; d = unit(np.array([g * .12, 0, 1.])); u = np.array([d[2], 0, -d[0]]); w = one('foot' + s)
        z = np.array([-.086, -.078, -.05, .0, .05, .10, .145, .176, .192, .196]) * k; wide = np.array([.012, .036, .046, .048, .049, .053, .054, .045, .026, .006]) * k; high = np.array([.050, .085, .108, .120, .112, .088, .072, .060, .044, .030]) * k
        P = np.concatenate([c + d * q + np.cos(a)[:, None] * u * r * (1 - .18 * np.clip(np.sin(a), 0, 1) ** 2)[:, None] + np.clip(h * (.36 + .64 * np.sin(a)), 0, None)[:, None] * [0, 1, 0] for q, r, h in zip(z, wide, high)]); I = grid(len(z), cols, True); I = I if (np.cross(P[I[40, 1]] - P[I[40, 0]], P[I[40, 2]] - P[I[40, 0]]) @ (P[I[40]].mean(0) - P.mean(0))) > 0 else I[:, ::-1]
        sole = P[:, 1] < .020 * k; B.add(P, I, w, np.where(sole[:, None], [0, 0, 0, .05], leather[0]), np.where(sole[:, None], [0, .6, 0], leather[1]), most=200)
        top = np.array([.200, .185, .150, .10, .07]) * k; r = np.array([.034, .042, .047, .052, .053]) * k; Q = np.concatenate([c + np.stack([np.cos(a) * q, 0 * a + y, np.sin(a) * q * 1.12 - .008], 1) for y, q in zip(top, r)]); lean = sm(.11, .20, Q[:, 1]); I = grid(5, cols, True); I = I if (np.cross(Q[I[30, 1]] - Q[I[30, 0]], Q[I[30, 2]] - Q[I[30, 0]]) @ ((Q[I[30]].mean(0) - c) * [1, 0, 1])) > 0 else I[:, ::-1]
        B.add(Q, I, two('foot' + s, 'shin' + s, lean), leather[0], leather[1])

def mittens(B, o, J, i):
    g = SRC[o['sex']]['gear_xc']; ids = g['_MATID'].ravel().astype(int); p = g['POSITION'][np.unique(g['indices'][np.isin(ids[g['indices'][:, 0]], (GLOVE,))])].astype(float); k_ = 1 if o['sex'] == 'm' else .9
    for s in 'LR':
        h = J['hand' + s]; d = unit(h - J['fore' + s]); q = p[(np.linalg.norm(p - h, axis=1) < .22)]; q = q[np.sign(q[:, 0]) == np.sign(h[0])] - h; flat = q - np.outer(q @ d, d); _, _, v = np.linalg.svd(flat - flat.mean(0), full_matrices=False); wide = unit(v[0] - d * (v[0] @ d)); palm = np.cross(d, wide)
        near = q[(q @ d > .0) & (q @ d < .09)] @ wide; wide = wide * (1 if near.max() > -near.min() else -1); inner = unit(-h * [1, 0, 0] + [0, 0, -.02]); palm = palm * np.sign(palm @ inner or 1)
        along = np.array([-.085, -.03, .0, .045, .09, .135, .165, .176]) * k_; ww = np.array([.050, .047, .036, .047, .049, .043, .028, .004]) * k_; tt = np.array([.047, .044, .033, .031, .029, .025, .016, .003]) * k_
        c = h + along[:, None] * d + (np.clip(along, 0, 1) ** 2 * 1.3)[:, None] * palm; P, I = rings(c, [wide] * 8, [palm] * 8, np.stack([ww, tt], 1), 9); P2, I2 = rings([h + (d * .035 + wide * .030) * k_, h + (d * .062 + wide * .058 + palm * .008) * k_, h + (d * .088 + wide * .070 + palm * .012) * k_, h + (d * .100 + wide * .073 + palm * .012) * k_], [np.cross(unit(d + wide), palm)] * 4, [palm] * 4, np.array([[.020, .019], [.019, .018], [.014, .013], [.002, .002]]) * k_, 6)
        turn = lambda P, I: I if (np.cross(P[I[0, 1]] - P[I[0, 0]], P[I[0, 2]] - P[I[0, 0]]) @ (P[I[0]].mean(0) - P[:len(P) // 2].mean(0))) > 0 else I[:, ::-1]
        look = ((0, 0, .7, .8), (0, .8, 0, .7), (.6, 0, 0, .5), (0, .1, .1, .25))[i % 4]
        for a, b in ((P, I), (P2, I2)): B.add(a, turn(a, b), one('hand' + s), look)

def head(B, o, J, i):
    h = SRC[o['sex']]['head']; idx = h['indices']; ids = h['_MATID'].ravel().astype(int)[idx[:, 0]]; T = h['TARGETS']; p = h['POSITION'] + sum(T[k] * v for k, v in o['face'].items()); w = weights(h); grin = T[SMILE] * 1.1 + T[OPEN] * 1.25; X, Y, Z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    v = lambda *n: np.unique(idx[np.isin(ids, n)]); face = v(SKIN); mid = face[X[face] < .012]; tip = p[mid[Z[mid].argmax()]]; eye = p[v(EYE)]; ex, ey, ez = np.abs(eye[:, 0]).mean(), eye[:, 1].mean(), eye[:, 2].max(); lips = p[v(SOLE)].mean(0)
    hat = SRC[o['sex']]['headband' if o['hat'] == 'band' else 'beanie']['POSITION'].astype(float); c = np.array([0, 0, hat[:, 2].mean()]); at = np.arctan2(hat[:, 0], hat[:, 2] - c[2]); a = np.arctan2(p[:, 0], Z - c[2]); edge = np.array([hat[np.abs(np.angle(np.exp(1j * (at - q)))) < .25][:, 1].min() for q in np.linspace(-math.pi, math.pi, 49)])
    rim = np.interp(a, np.linspace(-math.pi, math.pi, 49), edge); seen = (Y < rim + .02) & (Y > J['neck'][1] - .01) & ((Z > c[2] - .02) | (o['hat'] != 'hood')); front = sm(tip[2] - .10, tip[2] - .05, Z); g = lambda x, y, sx, sy: np.exp(-((X - x) / sx) ** 2 - ((Y - y) / sy) ** 2) * front
    dark = 1 - .22 * g(ex, ey + .004, .02, .013) - .16 * g(0, tip[1] - .011, .014, .004); lip = np.clip(1.4 * g(0, lips[1] + .001, .024, .0085), 0, 1); blush = np.clip(.5 * g(.042, tip[1] + .002, .022, .02) + .45 * g(0, tip[1], .012, .012) + .75 * lip, 0, 1)
    beard = o.get('beard', 0) * sm(lips[1] + .028, lips[1] + .006, Y) * (1 - lip) * sm(c[2] - .01, c[2] + .03, Z) * sm(J['neck'][1] + .02, J['neck'][1] + .06, Y); nape = sm(c[2] + .0, c[2] - .03, Z) * sm(J['head'][1] - .03, J['head'][1] + .0, Y); z = np.zeros(len(p))
    k = (ids == SKIN) & seen[idx].any(1); near = np.clip(g(ex, ey, .035, .022) + g(0, lips[1], .035, .022) + .7 * g(0, tip[1], .02, .03), 0, 1); mid_ = np.array([0, ey - .03, c[2]]); warp = mid_ + (p - mid_) * (1 + 1.1 * front + 1.2 * near)[:, None]; kinds = np.stack([blush, z, np.maximum(beard, nape)], 1)
    B.add(p, idx[k], w, np.stack([z, z, z, dark * (1 - .06 * lip)], 1), kinds, grin, most=820, warp=warp)
    B.add(p, idx[ids == SHOE], w, (0, 0, 0, .22), (1, 0, 0), grin, most=60); B.add(p, idx[ids == SOLE], w, (0, 0, 0, .8), (0, .95, 0), grin)
    for q, area, kind, most in ((EYE, .85, (0, .95, 0), 44), (IRIS, (.28, .2, .36)[i % 3], (0, (.75, .2, .85)[i % 3], 0), 36), (PUPIL, .02, (0, 1, 0), 24)): B.add(p, idx[ids == q], w, (0, 0, 0, area), kind, most=most)
    F = cKDTree(p[face[Z[face] > tip[2] - .07]][:, :2]); fz = p[face[Z[face] > tip[2] - .07]][:, 2]; on = lambda q: np.c_[q, fz[F.query(q)[1]]]
    for s in (1, -1):
        t = np.linspace(0, 1, 6); brow = np.concatenate([np.c_[s * (ex + (t - .45) * .042), ey + .0185 + .006 * np.sin(t * 2.4) - .004 * t + d * (1 - .6 * t)] for d in (-.0028, .0028)]); lash = np.concatenate([np.c_[s * (ex + (t - .5) * .030), ey + .0072 * np.sin(t * math.pi) + d] for d in (-.0008, .0014)])
        for line, lift, area in ((brow, .0022, .7), (lash, .0028, .10)): P = on(line) + [0, 0, lift]; I = grid(2, 6, False); B.add(P, I if s > 0 else I[:, ::-1], one('head'), (0, 0, 0, area), (0, 0, 1))
    if o.get('glasses') or o.get('shade'): spectacles(B, o, (ex, ey, ez))
    return c[2], rim

def spectacles(B, o, eye):
    ex, ey, ez = eye; dark = o.get('shade'); r = np.array([0, .6, 1]); a = np.arange(10) / 10 * math.tau
    for s in (1, -1):
        P = np.concatenate([np.stack([s * ex + np.cos(a) * .0235 * k, ey - .002 + np.sin(a) * .0175 * k, 0 * a + ez + .013 - .10 * (np.abs(s * ex + np.cos(a) * .0235 * k)) ** 1.4 * .35], 1) for k in ((r) if dark else (.86, 1.02))])
        B.add(P, grid(len(P) // 10, 10, True), one('head'), (0, 0, 0, .05), (0, 1, 0)); x = s * (ex + .022); bar = np.array([[x, ey + .004, ez + .008], [x, ey - .001, ez + .008], [s * .076, ey + .003, ez - .085], [s * .076, ey - .001, ez - .085]]); B.add(np.r_[bar, bar], np.array([[0, 1, 2], [1, 3, 2], [4, 6, 5], [5, 6, 7]]), one('head'), (0, 0, 0, .05), (0, 1, 0))
    bridge = np.array([[-.009, ey + .004, ez + .014], [-.009, ey + .0005, ez + .014], [.009, ey + .004, ez + .014], [.009, ey + .0005, ez + .014]]); B.add(bridge, np.array([[0, 1, 2], [1, 3, 2]]), one('head'), (0, 0, 0, .05), (0, 1, 0))

def headwear(B, o, J, cz):
    src = SRC[o['sex']]; bn = src['beanie']['POSITION'].astype(float); low, top = bn[:, 1].min(), bn[:, 1].max(); c = np.array([0, low, cz]); rib = lambda p, n: np.abs(np.arctan2(p[:, 0], p[:, 2] - cz)) * n / math.pi + 1e-3; ones = lambda n, *a: np.tile(np.array(a, float), (n, 1))
    def put(name, k, area, kind, seam, most): s = src[name]; p = c + (s['POSITION'] - c) * k; B.add(p, s['indices'], weights(s), area, kind, seam=(lambda q: rib(q, seam)) if seam else 0, most=most)
    if o['hat'] == 'hood': put('beanie', [1.03, 1.0, 1.03], (0, 0, 1, .8), (0, 0, 0), 20, 200); return hood(B, o, J, (cz, top))
    if o['hat'] == 'band': put('beanie', [1.03, 1.02, 1.04], (0, 0, 0, .9), (0, 0, 1), 18, 260); put('headband', [1.09, 1, 1.09], (0, 0, 1, 1), (0, 0, 0), 0, 160)
    else: put('beanie', [1.10, 1.09, 1.10], (0, 0, 1, 1), (0, 0, 0), 20 if o['hat'] in ('bobble', 'beanie') else 0, 420)
    if o['hat'] == 'bobble': ball(B, np.array([0, low + (top - low) * 1.09 + .030, cz - .012]), .047, (.0, 0, .35, 1), (0, .6, 0))
    if o['hat'] in ('bobble', 'beanie', 'flaps'):
        a = np.arange(22) / 22 * math.tau; at = np.arctan2(bn[:, 0], bn[:, 2] - cz); wide = np.hypot(bn[:, 0], bn[:, 2] - cz); near = [np.abs(np.angle(np.exp(1j * (at - x)))) < .3 for x in a]; yy = np.array([bn[k][:, 1].min() for k in near]); r = np.array([wide[k & (bn[:, 1] < y + .025)].max() for k, y in zip(near, yy)]) * 1.09
        P = np.concatenate([np.stack([np.sin(a) * (r + d), yy + y, cz + np.cos(a) * (r + d)], 1) for y, d in ((.012, -.030), (.0, -.004), (.0, .007), (.034, .009), (.042, .0))]); f = np.ones((len(P), 1)); B.add(P, grid(5, 22, True), one('head'), f * [0, 0, .75, .9], f * [0, (.4, 0, .1, .22)[B.tag % 4], 0], seam=rib(P, 22))
    if o['hat'] == 'cap': v = np.array([[x * .080, low + .050 - b * .014 - .022 * x * x, cz + .098 + b * .078 * math.sqrt(max(.05, 1 - (x * .85) ** 2)) - .03 * x * x] for b in (0, 1) for x in np.linspace(-1, 1, 8)]); I = grid(2, 8, False); B.add(np.r_[v, v - [0, .003, 0]], np.r_[I[:, ::-1], I + 16], one('head'), (0, 0, 1, .8))
    if o['hat'] == 'flaps':
        for s in (1, -1): t = np.linspace(0, 1, 5); P = np.concatenate([np.stack([s * (.092 - .010 * t + e), low + .02 - t * .115, cz + .012 + x * (.045 - .030 * t ** 2)], 1) for e in (.012, 0) for x in (-1, 1)]); I = np.r_[grid(2, 5, False), grid(2, 5, False)[:, ::-1] + 10]; B.add(P, I if s < 0 else I[:, ::-1], one('head'), (0, 0, .9, .85), (0, .2, 0))

def ball(B, c, r, area, kind):
    rng = np.random.default_rng(3); a, b = np.linspace(.02, math.pi - .02, 7), np.arange(10) / 10 * math.tau; q = np.array([[math.sin(x) * math.cos(y), math.cos(x), math.sin(x) * math.sin(y)] for x in a for y in b]); B.add(c + q * r * rng.uniform(.9, 1.1, (len(q), 1)), grid(7, 10, True), one('head'), area, kind)

def hood(B, o, J, at):
    """Jacket hood around the head with a soft edge."""
    cz, top = at; cy = J['head'][1] + .055; rows, cols = 9, 22; P, S = [], []
    for r in range(rows):
        t = r / (rows - 1); th = .74 + 1.93 * t; a = np.arange(cols) / cols * math.tau; q = np.stack([np.sin(th) * np.sin(a) * .118, np.sin(th) * np.cos(a) * (.150 + .02 * (np.cos(a) < 0)), np.cos(th) * .135 + 0 * a], 1); P.append(q + [0, cy, cz + .012]); S.append(np.full(cols, t))
    P = np.concatenate(P); f = np.ones((len(P), 1)); w = two('head', 'chest', sm(cy - .06, cy - .16, P[:, 1])); B.add(P, grid(rows, cols, True), w, f * [1, 0, 0, .9]); B.add(P * [.95, 1, 1], grid(rows, cols, True)[:, ::-1], w, f * [.6, 0, 0, .35]); edge = P[:cols]; c = edge.mean(0); out = unit(edge - c); b = np.arange(6) / 6 * math.tau
    Q = np.concatenate([edge + out * math.cos(x) * .017 + np.array([0, 0, 1]) * math.sin(x) * .017 for x in b]); I = np.array([t for r in range(6) for k in range(cols) for a, d, e, g in [(r * cols + k, r * cols + (k + 1) % cols, (r + 1) % 6 * cols + k, (r + 1) % 6 * cols + (k + 1) % cols)] for t in ((a, d, g), (a, g, e))]); fur = o['build'] > .8
    B.add(Q, I[:, ::-1], np.tile(w[:cols], (6, 1)), np.ones((len(Q), 1)) * ([0, 0, 0, .75] if fur else [.8, 0, .2, .8]), np.ones((len(Q), 1)) * ([0, .8, .3] if fur else [0, 0, 0]), seam=np.tile(np.arange(cols) * .5, 6) * (1 if fur else 0))

def around(B, o, J, cz):
    """Scarf or collar, and hair that shows below the hat."""
    n = J['neck']; d, u, v = frame((.02, 1, .10)); cols = 18
    def tube(c, r0, r1, fat, area, seam, kind=(0, 0, 0)):
        b = np.arange(6) / 6 * math.tau; a = np.arange(cols) / cols * math.tau; P = np.array([c + (u * math.cos(x) * r0 + v * math.sin(x) * r1) * (1 + fat * math.cos(y)) + d * fat * r0 * math.sin(y) * 1.5 for y in b for x in a]); I = np.array([t for r in range(6) for k in range(cols) for q, e, f, g in [(r * cols + k, r * cols + (k + 1) % cols, (r + 1) % 6 * cols + k, (r + 1) % 6 * cols + (k + 1) % cols)] for t in ((q, e, g), (q, g, f))])
        if (np.cross(P[I[0, 1]] - P[I[0, 0]], P[I[0, 2]] - P[I[0, 0]]) @ (P[I[0]].mean(0) - c)) < 0: I = I[:, ::-1]
        B.add(P, I, one('neck') * .5 + one('chest') * .5, area, kind, seam=np.repeat(np.arange(6) * .5, cols) * seam)
    if o['neck'] == 'scarf':
        tube(n + [0, .000, .012], .104, .098, .25, (0, 0, 1, 1), 1); body = np.concatenate([q[0] for q in B.parts[:1]]); body = body[body[:, 2] > n[2] + .03]; lie = cKDTree(body[:, :2]); tube(n + [0, .036, .018], .092, .090, .24, (0, 0, 1, .88), 1); s = 1 if o['build'] > .35 else -1
        t = np.linspace(0, 1, 6); xy = lambda x: np.stack([s * (.05 + x * .034) + .01 * np.sin(t * 5), n[1] - .02 - t * .30], 1); deep = np.maximum.accumulate(np.max([body[lie.query(xy(x), 4)[1]][:, :, 2].max(1) for x in (-1, 1)], 0)); ends = np.concatenate([np.c_[xy(x), deep + .008 + .012 * e] for e in (1, 0) for x in (-1, 1)]); I = np.r_[grid(2, 6, False), grid(2, 6, False)[:, ::-1] + 12]; B.add(ends, I if s < 0 else I[:, ::-1], one('chest'), (0, 0, 1, .95), seam=np.tile(t * 6, 4))
    else: tube(n + [0, .012, .012], .094, .092, .20, (1, 0, 0, .92), 0); tube(n + [0, .040, .016], .086, .085, .16, (1, 0, 0, .84), 0)
    if o.get('hair') == 'long':
        rows, k = 7, 16; a = np.linspace(-1.78, 1.78, k); y0 = J['head'][1] + .045; P = np.concatenate([np.stack([np.sin(a) * (.080 + .026 * t + .006 * np.cos(a * 7)), y0 - t * (.27 - .10 * (np.abs(a) / 1.78) ** 4) + .012 * np.cos(a * 5), cz - .004 - np.cos(a) * (.094 + .040 * t) - .01 * t], 1) for t in np.linspace(0, 1, rows)]); t = np.repeat(np.linspace(0, 1, rows), k); I = grid(rows, k, False)
        z = 0 * t; lay = np.stack([z, z, z, .75 + .25 * np.tile(np.cos(a * 9), rows)], 1); B.add(np.r_[P, P * [.94, 1, 1] + [0, 0, .008]], np.r_[I, I[:, ::-1] + len(P)], np.tile(two('head', 'chest', sm(.35, 1, t)), (2, 1)), np.r_[lay, lay * .6], (0, 0, 1), seam=np.tile(np.tile(np.abs(a) * 3.5, rows), 2))
    if o.get('hair') == 'tail':
        t = np.linspace(0, 1, 7); c = np.stack([0 * t, J['head'][1] + .045 - .20 * t ** 1.5, cz - .100 - .055 * np.sin(t * 2.6)], 1); P, I = rings(c, [np.array([1., 0, 0])] * 7, [np.array([0, 0, 1.])] * 7, np.stack([.012 + .022 * np.sin(t * 2.9 + .2), .010 + .018 * np.sin(t * 2.9 + .2)], 1), 7); B.add(P, I, two('head', 'chest', sm(.5, 1.2, np.repeat(t, 7))), (0, 0, 0, .9), (0, 0, 1), seam=np.tile(np.arange(7) * .5, 7))

def openness(P, N, I):
    """How much of the sky a point sees past the body it belongs to."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    tree = BVHTree.FromPolygons(P.tolist(), I.tolist()); k = 40; t = np.arccos(np.sqrt(1 - (np.arange(k) + .5) / k)); f = np.arange(k) * 2.39996; ray = np.stack([np.sin(t) * np.cos(f), np.sin(t) * np.sin(f), np.cos(t)], 1); out = np.zeros(len(P))
    for i, (p, n) in enumerate(zip(P, N)):
        u = unit(np.cross(n, [0, 0, 1.] if abs(n[2]) < .9 else [1., 0, 0])); m = np.stack([u, np.cross(n, u), n]); hits = [tree.ray_cast(Vector(p + n * .004), Vector(d), .30)[3] for d in ray @ m]; out[i] = np.mean([1 if h is None else min(1, h / .30) * .8 for h in hits])
    return np.clip(out, 0, 1)

def person(i):
    o = PEOPLE[i]; J = {k: np.array(v) for k, v in RIG[o['sex']]['joints'].items()}; B = Body(i); coat(B, o, J, i); shoes(B, o, i); mittens(B, o, J, i); n = len(B.parts); cz, _ = head(B, o, J, i); headwear(B, o, J, cz); around(B, o, J, cz); k = o.get('head', 1)
    if k != 1: c = J['head'] - [0, .05, 0]; B.parts[n:] = [(c + (p - c) * (1 + (k - 1) * w[:, [BONES.index('head')]]), idx, w, a, kd, f * k, s) for p, idx, w, a, kd, f, s in B.parts[n:]]
    P, I, W, A, K, F, S = B.done(); N = normals(P, I); sky = openness(P, N, I); order = np.argsort(-W, 1)[:, :2]; w2 = np.take_along_axis(W, order, 1); w2 = w2 / w2.sum(1, keepdims=True); byte = lambda a: np.round(np.clip(a, 0, 1) * 255).astype('uint8')
    bone = np.c_[order.astype('uint8'), byte(w2[:, :1]), byte(sky)]; return P, N, I, dict(_AREA=byte(A), _KIND=np.c_[byte(K), np.full(len(P), 0 if o['sex'] == 'm' else 255, 'uint8')], _BONE=bone, _FACE=np.c_[np.round(np.clip(F, -.06, .06) / .06 * 32767), np.round(np.clip(S, -60, 60) / 60 * 32767)].astype('int16'))

def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); G = Glb(); mat = G.material('people')
    for i in range(len(PEOPLE)): P, N, I, extra = person(i); G.node(name=f'p{i}', mesh=G.mesh(f'p{i}', P, N, I, None, extra=extra, mat=mat)); print(i, len(P), len(I), flush=True)
    G.write(OUT + '/models/people.glb'); print(os.path.getsize(OUT + '/models/people.glb') // 1024, 'KB')

main()
