"""Spectators in winter clothes, made from the athletes' bodies: quilted jackets, trousers, hats, scarves, sixteen characters with a calm and a cheering pose.
Usage: build_people.py <public/assets> <work dir> models | cells <i,j,...> | pack
Near models carry both poses (POSITION, _POSB) and _AREA = jacket, trousers, hat and scarf, brightness. The atlas keeps the same areas for the far crowd."""
import sys, os, json, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pygltf_read as R
from glb import Glb

OUT, WORK, STEP = sys.argv[1:4]
RIG = json.load(open(OUT + '/models/athlete_rig.json')); SRC = {g: R.load(f'{OUT}/models/athlete_{g}.glb') for g in 'mw'}
B = ['hips', 'spine', 'spine2', 'chest', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot')]
PARENT = dict(spine='hips', spine2='spine', chest='spine2', neck='chest', head='neck')
for s in 'LR': PARENT.update({'clav' + s: 'chest', 'arm' + s: 'clav' + s, 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s})
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)

def weights(m):
    w = np.zeros((len(m['POSITION']), len(B))); np.put_along_axis(w, m['JOINTS_0'].astype(int), m['WEIGHTS_0'], 1) if False else [np.add.at(w, (np.arange(len(w)), m['JOINTS_0'][:, k].astype(int)), m['WEIGHTS_0'][:, k]) for k in range(4)]; return w
def aim(J, bone, child, to):
    """Rotation that turns a bone from its rest direction to `to`."""
    a = unit(J[child] - J[bone]); b = unit(np.array(to, float)); v = np.cross(a, b); c = a @ b
    if c < -.9999: return np.diag([1., -1, -1])
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def euler(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z); return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def skin(J, W, P, N, world):
    """world = {bone: world rotation}. Bones without an entry follow their parent."""
    A, t = {}, {}
    for b in B: A[b] = world.get(b, A.get(PARENT.get(b), np.eye(3))); t[b] = J[b] if b not in PARENT else t[PARENT[b]] + A[PARENT[b]] @ (J[b] - J[PARENT[b]])
    M = np.stack([A[b] for b in B]); T = np.stack([t[b] - A[b] @ J[b] for b in B]); return np.einsum('vb,bij,vj->vi', W, M, P) + W @ T, unit(np.einsum('vb,bij,vj->vi', W, M, N))

def arms(J, l, r, twist=.0): return {k + s: aim(J, k + s, c + s, (d[0] * (1 if s == 'L' else -1), d[1], d[2])) for s, q in (('L', l), ('R', r)) for k, c, d in (('arm', 'fore', q[0]), ('fore', 'hand', q[1]))}
UPP = lambda a=.28, f=.1: ((a, .95, .05), (f, .98, .12)); POCKET = ((.30, -.95, -.10), (-.42, -.72, .55)); DOWN = ((.22, -.97, .02), (.12, -.95, .28)); CLAP = ((.30, -.62, .60), (-.62, .42, .66)); PHONE = ((.22, -.55, .70), (-.38, .82, .42)); SHOUT = ((.52, -.55, .60), (-.62, .78, .12)); FIST = ((.60, .52, .30), (.02, .98, .15)); RAIL = ((.30, -.80, .50), (-.10, -.45, .88)); FOLD = ((.34, -.90, .22), (-.92, .08, .38)); FLAG = ((.42, .30, .72), (.10, .92, .32)); WIDE = ((.72, .66, .12), (.42, .90, .10)); BELL = ((.35, -.82, .42), (.10, .55, .82))
#   sex face  jacket(length, thickness, quilt) hat            calm (left, right)  excited              turn
PEOPLE = [('m', 0, (.02, .034, .105), 'bobble', (POCKET, POCKET), (UPP(), UPP(.4)), .25), ('w', 1, (-.10, .036, .085), 'bobble', (FOLD, FOLD), (CLAP, CLAP), -.2), ('m', 2, (.05, .024, 0), 'beanie', (DOWN, POCKET), (FIST, DOWN), .1), ('w', 3, (.02, .036, .09), 'beanie', (PHONE, PHONE), (WIDE, WIDE), 0),
          ('m', 4, (-.04, .040, .12), 'cap', (RAIL, RAIL), (SHOUT, SHOUT), -.3), ('w', 0, (.04, .022, 0), 'band', (CLAP, CLAP), (UPP(.5, .3), UPP(.5, .3)), .3), ('m', 1, (.02, .022, 0), 'bobble', (DOWN, BELL), (POCKET, FLAG), .15), ('w', 2, (-.16, .034, .11), 'bobble', (POCKET, DOWN), (UPP(), CLAP), -.1),
          ('m', 3, (.03, .036, .095), 'beanie', (FOLD, FOLD), (WIDE, FIST), -.25), ('w', 4, (.05, .036, .075), 'band', (BELL, POCKET), (FIST, FIST), .2), ('m', 0, (-.12, .026, 0), 'beanie', (SHOUT, SHOUT), (UPP(.6, .45), UPP(.6, .45)), 0), ('w', 1, (.0, .040, .12), 'beanie', (DOWN, DOWN), (FLAG, CLAP), .35),
          ('m', 2, (.02, .036, .085), 'band', (CLAP, CLAP), (UPP(.2, -.1), UPP(.2, -.1)), -.15), ('w', 3, (.03, .024, 0), 'cap', (RAIL, RAIL), (CLAP, FIST), .1), ('m', 4, (.05, .032, .1), 'bobble', (POCKET, PHONE), (FIST, WIDE), .3), ('w', 0, (.02, .032, .08), 'beanie', (FOLD, POCKET), (SHOUT, UPP()), -.35)]

def smooth(p, idx, it, lam, k):
    _, w = np.unique(np.round(p * 5000).astype(int), axis=0, return_inverse=True); w = w.reshape(-1); m = w.max() + 1; q = np.zeros((m, 3)); q[w] = p; kk = np.zeros((m, 1)); kk[w, 0] = k; e = np.unique(np.sort(w[np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]])], 1), axis=0); e = e[e[:, 0] != e[:, 1]]; deg = np.bincount(e.ravel(), minlength=m)[:, None]
    for _ in range(it): s = np.zeros((m, 3)); np.add.at(s, e[:, 0], q[e[:, 1]]); np.add.at(s, e[:, 1], q[e[:, 0]]); q += lam * kk * (s / np.maximum(deg, 1) - q)
    return q[w]
def normals(p, idx):
    _, w = np.unique(np.round(p * 5000).astype(int), axis=0, return_inverse=True); w = w.reshape(-1); f = np.cross(p[idx[:, 1]] - p[idx[:, 0]], p[idx[:, 2]] - p[idx[:, 0]]); n = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(n, w[idx[:, k]], f)
    return unit(n[w])
def tube(c, d, r, rows, cols, prof):
    """Closed ring around the axis d with a round profile."""
    d = unit(np.array(d, float)); u = unit(np.cross(d, [0, 0, 1.0])); v = np.cross(d, u); return np.array([c + (u * math.cos(a) * r[0] + v * math.sin(a) * r[1]) * (1 + prof * math.cos(b)) + d * prof * r[0] * math.sin(b) * 1.5 for b in np.arange(rows) / rows * math.tau for a in np.arange(cols) / cols * math.tau]), np.array([q for i in range(rows) for k in range(cols) for a, b, c_, e in [(i * cols + k, i * cols + (k + 1) % cols, (i + 1) % rows * cols + k, (i + 1) % rows * cols + (k + 1) % cols)] for q in ((a, b, c_), (b, e, c_))])

def person(i, light=False):
    """-> joints, rest vertices, triangles, bone weights, area colour (jacket, trousers, hat, light). light thins every part on its own, at rest, where hands and jacket are apart."""
    sex, face, (hem, thick, quilt), hat, *_ = PEOPLE[i]; src = SRC[sex]; J = {k: np.array(v) for k, v in RIG[sex]['joints'].items()}; rng = np.random.default_rng(i); parts = []
    def add(p, idx, w, area, most): parts.append((p, idx, np.broadcast_to(w, (len(p), len(B))) if w.ndim == 1 else w, np.broadcast_to(np.array(area, float), (len(p), 4)) if np.ndim(area) == 1 else area, most))
    one = lambda b: np.eye(len(B))[B.index(b)]
    m = src['suit']; p, idx, w = m['POSITION'].astype(float), m['indices'], weights(m); armw = w[:, [B.index(k + s) for s in 'LR' for k in ('arm', 'fore', 'hand', 'clav')]].sum(1); y = p[:, 1]; hy = J['hips'][1] - .06 - hem; torso = 1 - armw
    q = smooth(p, idx, 40, .55, np.clip(torso, 0, 1) * sm(hy - .1, hy, y)); q = smooth(q, idx, 6, .5, np.ones(len(p))); cz_ = J['spine2'][2] + .012; an = np.arctan2(q[:, 0], q[:, 2] - cz_); rr = np.hypot(q[:, 0], q[:, 2] - cz_); box = ((np.abs(np.sin(an)) / (.182 if sex == 'm' else .168)) ** 2.6 + (np.abs(np.cos(an)) / (.128 if sex == 'm' else .124)) ** 2.6) ** (-1 / 2.6); inside = sm(.75, .98, torso) * sm(hy - .12, hy - .02, y) * (1 - sm(J['chest'][1] + .10, J['chest'][1] + .24, y)); grow_ = (np.maximum(rr, box) * .8 + box * .2 - rr) * inside / np.maximum(rr, 1e-3); q[:, 0] += q[:, 0] * grow_; q[:, 2] += (q[:, 2] - cz_) * grow_; q = smooth(q, idx, 5, .5, np.clip(torso, 0, 1)); q = smooth(q, idx, 45, .5, np.clip(torso, 0, 1) * np.exp(-((y - J['chest'][1] - .10) / .11) ** 2) * (np.abs(p[:, 0]) < .15))
    n = normals(q, idx); along = np.zeros(len(p)); 
    for s in 'LR': d = unit(J['hand' + s] - J['arm' + s]); along += np.where(np.sign(p[:, 0]) == np.sign(J['arm' + s][0]), (p - J['arm' + s]) @ d, 0) * (armw > .5)
    c = np.where(armw > .5, along + .03, y); puff = np.abs(np.sin(c / quilt * math.pi)) ** .55 if quilt else .5 + .2 * np.sin(c * 47 + 3 * np.sin(p[:, 0] * 23) + i) * np.sin(p[:, 2] * 31 + i); t = thick * (.45 + .55 * puff) * np.where(armw > .5, .72, 1) * (1 - .6 * sm(J['neck'][1] - .05, J['neck'][1], y)); belly = .02 * rng.random() * np.exp(-((y - J['spine'][1]) / .12) ** 2) * np.clip(n[:, 2], 0, 1)
    cuff = np.clip(((J['handL'] - J['armL']) @ unit(J['handL'] - J['armL']) - along) / .05, .25, 1); jac = q + n * (t * np.where(armw > .5, cuff, 1) + belly)[:, None]
    jac[:, 1] = np.where((armw < .45) & (jac[:, 1] < hy), hy, jac[:, 1]); f = (armw[idx].mean(1) > .45) | (y[idx].max(1) > hy); shade = .62 + .38 * puff if quilt else np.full(len(p), .95); zipl = (np.abs(p[:, 0]) < .012) & (p[:, 2] > 0) & (armw < .3); shade = np.where(zipl, .45, shade); yoke = (y > J['chest'][1] + .10) | ((armw > .5) & (along < .12)) if i % 3 == 0 else np.zeros(len(p), bool); add(jac, idx[f], w, np.stack([np.where(yoke, .45, 1), np.zeros(len(p)), np.where(yoke, .55, 0), shade], 1), 640)
    leg = q + n * (.021 - .018 * sm(hy - .07, hy - .015, y) + .004 * np.sin(y * 58 + 2.4 * np.sin(p[:, 0] * 46 + i) + 1.7 * np.sin(p[:, 2] * 39)) + .008 * (1 - sm(J['footL'][1] + .08, J['footL'][1] + .22, y)))[:, None]; f2 = (y[idx].mean(1) < hy + .05) & (armw[idx].mean(1) < .3); add(leg, idx[f2], w, np.stack([np.zeros(len(p)), np.ones(len(p)), np.zeros(len(p)), .9 - .25 * sm(hy - .06, hy + .02, y)], 1), 300)
    g = src['gear_xc']; gid = g['_MATID'].ravel().astype(int); gi = g['indices']; gw = weights(g); gp = g['POSITION'].astype(float); gn = g['NORMAL']
    for ids, area, grow, most in (((3, 4), (0, .25, 0, .16), .008, 260), ((2, 8), (0, 0, .5, .32) if i % 2 else (.0, .3, 0, .16), .006, 190)): k = np.isin(gid[gi[:, 0]], ids) & (ids[0] == 2) | (ids[0] == 3) & (gp[gi][:, :, 1].mean(1) < .16); add(gp + gn * grow, gi[k], gw, area, most)
    h = src['head']; hp = h['POSITION'].astype(float); hi = h['indices']; hid = h['_MATID'].ravel().astype(int); mt = h['TARGETS'][face] if 'TARGETS' in h else 0; crown = hp[:, 1] > src['beanie']['POSITION'][:, 1].min() + .02; hp = hp + mt - (mt[crown].mean(0) if 'TARGETS' in h else 0); ev = hid[hi[:, 0]] == 0; tip = hp[(hid == 0) & (abs(hp[:, 0]) < .012)]; tip = tip[tip[:, 2].argmax()]; eye = hp[hid == 12]; ex, ey = abs(eye[:, 0]).mean(), eye[:, 1].mean(); X, Y, Z = np.abs(hp[:, 0]), hp[:, 1], hp[:, 2]
    dark = 1 - .45 * np.exp(-(((X - ex) / .02) ** 2 + ((Y - ey) / .010) ** 2)) * (Z > tip[2] - .07) - .5 * np.exp(-((Y - ey - .02) / .005) ** 2) * (X > .01) * (X < .055) * (Z > tip[2] - .07) - .28 * np.exp(-((X / .022) ** 2 + ((Y - tip[1] + .042) / .006) ** 2)) * (Z > tip[2] - .05); add(hp, hi[ev], weights(h), np.stack([0 * X, 0 * X, 0 * X, dark], 1), 440); eyes = {10: .8, 11: .3, 12: .05}
    for k, v in eyes.items(): add(hp, hi[hid[hi[:, 0]] == k], weights(h), (0, 0, 0, v), 20)
    hair = src['lod1_xc']; solid = hair['indices'][hair['_MATID'].ravel().astype(int)[hair['indices'][:, 0]] == 9]; add(hair['POSITION'].astype(float), solid, weights(hair), (0, .35, 0, [.2, .45, .3][i % 3]), 180)
    if hat != 'band' or True:
        s = src['headband' if hat == 'band' else 'beanie']; sp = s['POSITION'].astype(float); cz = np.array([0, sp[:, 1].min(), sp[:, 2].mean()]); sp = cz + (sp - cz) * [1.10, 1.08, 1.10]; rib = .8 + .2 * np.sin(np.arctan2(sp[:, 0], sp[:, 2] - cz[2]) * 26); add(sp, s['indices'], weights(s), np.stack([0 * rib, 0 * rib, 0 * rib + 1, rib], 1), 130)
        if hat == 'bobble':
            v = []; r_, c_ = 7, 9; top = np.array([0, sp[:, 1].max() + .028, cz[2] - .01]); v = np.array([top + .046 * np.array([math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)]) * rng.uniform(.88, 1.1) for a in np.linspace(.02, math.pi - .02, r_) for b in np.arange(c_) / c_ * math.tau]); add(v, np.array([t for a in range(r_ - 1) for b in range(c_) for p0, p1, p2, p3 in [(a * c_ + b, a * c_ + (b + 1) % c_, (a + 1) * c_ + b, (a + 1) * c_ + (b + 1) % c_)] for t in ((p0, p1, p2), (p1, p3, p2))]), one('head'), (0, 0, .35, 1), 64)
        if hat == 'cap': v = np.array([[a * .078, sp[:, 1].min() + .052 - b * .012 - .02 * a * a, sp[:, 2].max() - .02 + b * .075 * math.sqrt(max(.05, 1 - (a * .85) ** 2))] for b in (0, 1) for a in np.linspace(-1, 1, 7)]); add(v, np.array([t for a in range(6) for t in ((a, a + 7, a + 1), (a + 1, a + 7, a + 8))]), one('head'), (0, 0, 1, .7), 99)
    nk = J['neck']
    for o, r0, l in (((0, .005, .012), (.105, .098), 1.0), ((0, .042, .018), (.092, .088), .85)) if i % 4 != 2 else (((0, .015, .012), (.094, .09), .8),): v, t = tube(nk + np.array(o), (.02, 1, .10), r0, 6, 16, .26); add(v, t, one('neck') * .5 + one('chest') * .5, (0, 0, 1, l) if i % 4 != 2 else (1, 0, 0, .8), 96)
    if i % 4 == 1: v = np.array([nk + [.045 + .03 * a, -.02 - .10 * b, .155 + .012 * math.sin(b * 3) + .03 * min(b, 1)] for b in range(4) for a in (-1, 1)]); add(v, np.array([t for b in range(3) for t in ((b * 2, b * 2 + 2, b * 2 + 1), (b * 2 + 1, b * 2 + 2, b * 2 + 3))]), one('chest'), (0, 0, 1, .95), 99)
    P, I, W, A, o = [], [], [], [], 0
    for p_, i_, w_, a_, most in parts:
        u, inv = np.unique(i_, return_inverse=True); inv = inv.reshape(-1, 3)
        if light: co, inv, k = decimate(p_[u], inv, min(1, most / len(inv))); p_, w_, a_, u = co, w_[u][k], a_[u][k], np.arange(len(co))
        P.append(p_[u]); W.append(w_[u]); A.append(a_[u]); I.append(inv + o); o += len(u)
    return J, np.concatenate(P), np.concatenate(I), np.concatenate(W), np.concatenate(A)

def posed(i, calm, mesh=None):
    J, P, I, W, A = mesh or person(i); q = PEOPLE[i]; l, r = q[4] if calm else q[5]; lean = .14 if q[4][0] is RAIL and calm else .03 if calm else -.04; body = euler(lean, 0, (.03 if calm else -.02) * (1 if i % 2 else -1)); w = {'hips': np.eye(3), 'spine': euler(lean * .5), 'chest': body, 'neck': euler(lean * .3, .1 * (i % 3 - 1)), 'head': euler(-.02 if calm else -.12, .22 * ((i * 7) % 5 - 2) / 2, .05 * (i % 3 - 1)), **arms(J, l, r)}; st = .035
    for s, g in (('L', 1), ('R', -1)): w['thigh' + s] = aim(J, 'thigh' + s, 'shin' + s, (g * (.03 + st), -1, .03 * g * (1 if i % 2 else -1))); w['shin' + s] = aim(J, 'shin' + s, 'foot' + s, (g * .02, -1, -.02)); w['foot' + s] = euler(0, g * .25)
    N = normals(P, I); V, Nn = skin(J, W, P, N, w); V[:, 1] -= V[:, 1].min(); Q = euler(0, q[6]); return V @ Q.T, Nn @ Q.T, I, A

def decimate(P, I, ratio):
    """-> vertices, triangles, index of the nearest old vertex."""
    import bpy
    from scipy.spatial import cKDTree
    me = bpy.data.meshes.new('d'); me.from_pydata(P.tolist(), [], I.tolist()); ob = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(ob); w = ob.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-4; m = ob.modifiers.new('m', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); co = np.zeros(len(ev.vertices) * 3, 'f'); ev.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float); li = np.zeros(len(ev.loops), 'i'); ev.loops.foreach_get('vertex_index', li); bpy.data.objects.remove(ob); d, k = cKDTree(P).query(co, k=1); return co, li.reshape(-1, 3), k

def models():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); G = Glb(); mat = G.material('people')
    for i in (0, 1, 4, 5, 8, 9, 12, 13):
        mesh = person(i, True); (V, _, I, A), (V2, *_) = posed(i, True, mesh), posed(i, False, mesh); m = G.mesh(f'p{i}', V, normals(V, I), I, None, extra={'_POSB': V2.astype('float32'), '_AREA': np.round(np.clip(A, 0, 1) * 255).astype('uint8')}, mat=mat); G.node(name=f'p{i}', mesh=m); print(i, len(V), len(I), flush=True)
    G.write(OUT + '/models/people.glb'); print(os.path.getsize(OUT + '/models/people.glb') // 1024, 'KB')

CW, CH, HIGH = 128, 256, 2.3
def cells(ids):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.cycles.max_bounces = 2; sc.render.threads_mode = 'FIXED'; sc.render.threads = 1; sc.render.resolution_x, sc.render.resolution_y = CW * 2, CH * 2
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = HIGH; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi / 2, 0, 0); co.location = (0, -12, HIGH / 2 - .02)
    def material(kind):
        m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = kind; s = t.nodes.new('ShaderNodeBsdfDiffuse' if kind == 'light' else 'ShaderNodeEmission'); t.links.new(a.outputs['Vector'], s.inputs[0]); t.links.new(s.outputs[0], o.inputs[0]); return m
    mats = {k: material(k) for k in ('area', 'nn', 'light')}
    for i in ids:
        for pose in (0, 1):
            V, N, I, A = posed(i, pose == 0); N = normals(V, I); N = np.where((N[:, 2:] < 0), N * [1, 1, 0], N); at = dict(area=A[:, :3], nn=N * .5 + .5, light=np.repeat(A[:, 3:], 3, 1)); me = bpy.data.meshes.new('t'); me.from_pydata([(a, -c, b) for a, b, c in V], [], I.tolist()); ob = bpy.data.objects.new('t', me); sc.collection.objects.link(ob)
            for p in me.polygons: p.use_smooth = True
            for k, v in at.items(): me.attributes.new(k, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', v.astype('f').ravel())
            for k in mats: me.materials.clear(); me.materials.append(mats[k]); sc.cycles.samples = 48 if k == 'light' else 12; sc.render.filepath = f'{WORK}/{i}_{pose}_{k}.png'; bpy.ops.render.render(write_still=True)
            bpy.data.objects.remove(ob)
        print('cell', i, flush=True)

def pack():
    from PIL import Image
    from scipy.ndimage import distance_transform_edt
    load = lambda i, p, k: np.asarray(Image.open(f'{WORK}/{i}_{p}_{k}.png').convert('RGBA').resize((CW, CH), Image.LANCZOS)).astype(float) / 255; A, N = np.zeros((CH * 4, CW * 8, 4)), np.zeros((CH * 4, CW * 8, 3))
    for i in range(16):
        for p in (0, 1):
            a, n, l = (load(i, p, k) for k in ('area', 'nn', 'light')); al = a[..., 3]; k = distance_transform_edt(al < .6, return_distances=False, return_indices=True); fix = lambda c: (c[..., :3] / np.maximum(al, .1)[..., None])[k[0], k[1]]; r, c = (i // 8) * 2 + p, i % 8; s = np.s_[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW]; nn = fix(n); A[s] = np.dstack([fix(a), al]); N[s] = np.dstack([nn[..., 0], nn[..., 1], fix(l)[..., 0]])
    q = lambda x: Image.fromarray((np.clip(x, 0, 1) * 255).round().astype('uint8')); q(A).save(OUT + '/textures/people.webp', quality=88, method=6, exact=True); q(N).save(OUT + '/textures/people_normal.webp', quality=86, method=6); q(A).save(WORK + '/people.png'); q(N).save(WORK + '/people_n.png')

if STEP == 'models': models()
elif STEP == 'pack': pack()
else: cells([int(i) for i in sys.argv[4].split(',')])
