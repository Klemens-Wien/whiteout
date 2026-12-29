"""
Builds the athletes from the CC0 MakeHuman base mesh (hm08): body shaping, faces, reduced 20 bone rig, fists,
race suit, helmet, goggles, boots, bib, hair, LODs. Usage: python build_athletes.py <makehuman/data> <out dir>
"""
import sys, json, os
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, gaussian_filter1d
sys.path.insert(0, os.path.dirname(__file__))
from glb import Glb
import hair as H_
import headuv, field
import bpy

DATA, OUT = sys.argv[1], sys.argv[2]
T = DATA + '/targets/'

# ---------------------------------------------------------------- source mesh
V0, VT, F, g = [], [], {}, None
for l in open(DATA + '/3dobjs/base.obj'):
    if l.startswith('v '): V0.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '): g = l[2:].strip()
    elif l.startswith('f '): F.setdefault(g, []).append([[int(y) for y in t.split('/')[:2]] for t in l.split()[1:]])
V0, VT = np.array(V0), np.array(VT)
_tc = {}
def target(name):
    if name not in _tc:
        d = np.zeros_like(V0)
        for l in open(T + name + '.target'):
            if l[0] in '#\n': continue
            p = l.split(); d[int(p[0])] = [float(x) for x in p[1:4]]
        _tc[name] = d
    return _tc[name]
def both(name): return target(name.replace('?', 'l')) + target(name.replace('?', 'r'))
# What a living face does. Offsets are measured on the plain head and added to every face.
MOVES = {'blink': {'eye-?-closure': 1}, 'smile': {'mouth-corner-puller': .62, 'mouth-part-later': .16, 'mouth-retraction': .25, 'eye-?-slit': .22, 'eyebrows-?-up': .15}, 'open': {'mouth-open': .62}, 'strain': {'eyebrows-?-down': .8, 'eye-?-slit': .5, 'mouth-retraction': .35, 'nose-?-elevation': .4}}
def move(mix): return sum(w * sum(target('expression/units/caucasian/' + n.replace('?', s)) for s in (('left', 'right') if '?' in n else ('',))) for n, w in mix.items())
def shape(mix):
    v = V0.copy()
    for n, w in mix.items(): v += w * (both(n) if '?' in n else target(n))
    return v

BODY = {
    'm': {'macrodetails/caucasian-male-young': 1, 'macrodetails/universal-male-young-averagemuscle-minweight': .55, 'macrodetails/universal-male-young-maxmuscle-minweight': .3, 'macrodetails/universal-male-young-averagemuscle-averageweight': .15,
          'macrodetails/height/male-young-averagemuscle-minweight-maxheight': .12, 'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': .5, 'mouth/mouth-angles-up': .45, 'eyebrows/eyebrows-angle-down': .4},
    'w': {'macrodetails/caucasian-female-young': 1, 'macrodetails/universal-female-young-averagemuscle-minweight': .6, 'macrodetails/universal-female-young-maxmuscle-minweight': .25, 'macrodetails/universal-female-young-averagemuscle-averageweight': .15,
          'macrodetails/height/female-young-averagemuscle-minweight-maxheight': .1, 'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions': .5, 'mouth/mouth-angles-up': .6, 'eyebrows/eyebrows-angle-down': .4},
}
STOCKY = {'m': {'macrodetails/universal-male-young-maxmuscle-averageweight': .8, 'macrodetails/universal-male-young-averagemuscle-minweight': -.55}, 'w': {'macrodetails/universal-female-young-maxmuscle-averageweight': .8, 'macrodetails/universal-female-young-averagemuscle-minweight': -.6}}
FACES = {
    'm': [
        {'head/head-rectangular': .7, 'chin/chin-prominent-incr': .5, 'nose/nose-hump-incr': .6, 'cheek/?-cheek-bones-incr': .5, 'head/head-fat-decr': .5, 'chin/chin-width-incr': .4},
        {'head/head-oval': .7, 'nose/nose-scale-vert-incr': .5, 'nose/nose-point-up': .4, 'mouth/mouth-scale-horiz-incr': .4, 'head/head-age-incr': .25, 'eyes/?-eye-scale-decr': .3, 'cheek/?-cheek-volume-decr': .5},
        {'head/head-square': .6, 'nose/nose-width2-incr': .6, 'nose/nose-volume-incr': .4, 'chin/chin-cleft-incr': .8, 'eyebrows/eyebrows-trans-down': .5, 'mouth/mouth-lowerlip-volume-incr': .4, 'chin/chin-bones-incr': .6},
        {'macrodetails/asian-male-young': .9, 'macrodetails/caucasian-male-young': -.9, 'head/head-oval': .3, 'cheek/?-cheek-bones-incr': .3, 'head/head-fat-decr': .3},
        {'head/head-triangular': .5, 'nose/nose-greek-incr': .6, 'nose/nose-scale-horiz-decr': .4, 'forehead/forehead-scale-vert-incr': .5, 'mouth/mouth-angles-up': .4, 'head/head-fat-decr': .7, 'eyes/?-eye-scale-incr': .2},
        {'head/head-age-incr': .55, 'head/head-rectangular': .4, 'nose/nose-hump-incr': .9, 'nose/nose-scale-vert-incr': .4, 'cheek/?-cheek-volume-decr': .9, 'mouth/mouth-laugh-lines-in': .7, 'eyes/?-eye-eyefold-down': .5, 'chin/chin-height-incr': .4},
        {'head/head-diamond': .6, 'nose/nose-curve-concave': .7, 'nose/nose-width2-incr': .4, 'mouth/mouth-upperlip-volume-incr': .5, 'mouth/mouth-lowerlip-volume-incr': .6, 'cheek/?-cheek-bones-incr': .9, 'ears/?-ear-wing-incr': .6, 'eyebrows/eyebrows-angle-up': .6, 'eyes/?-eye-trans-out': .4},
        {'head/head-oval': .5, 'head/head-fat-incr': .35, 'chin/chin-triangle': .7, 'nose/nose-point-down': .6, 'nose/nose-volume-incr': .5, 'mouth/mouth-scale-horiz-decr': .5, 'forehead/forehead-temple-decr': .5, 'eyes/?-eye-corner1-up': .5, 'eyebrows/eyebrows-trans-up': .4, 'head/head-age-incr': .2},
    ],
    'w': [
        {'head/head-oval': .7, 'nose/nose-point-up': .5, 'cheek/?-cheek-bones-incr': .5, 'mouth/mouth-scale-horiz-incr': .3, 'eyes/?-eye-scale-incr': .3},
        {'head/head-rectangular': .5, 'chin/chin-width-incr': .3, 'nose/nose-hump-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .4, 'head/head-fat-decr': .4},
        {'head/head-round': .6, 'nose/nose-volume-incr': .3, 'cheek/?-cheek-volume-incr': .4, 'mouth/mouth-angles-up': .5},
        {'macrodetails/asian-female-young': .9, 'macrodetails/caucasian-female-young': -.9, 'head/head-oval': .3},
        {'head/head-invertedtriangular': .5, 'nose/nose-greek-incr': .4, 'forehead/forehead-scale-vert-incr': .3, 'eyebrows/eyebrows-angle-up': .5, 'cheek/?-cheek-bones-incr': .6},
        {'head/head-age-incr': .4, 'head/head-oval': .4, 'nose/nose-scale-vert-incr': .5, 'nose/nose-scale-horiz-decr': .4, 'cheek/?-cheek-volume-decr': .7, 'mouth/mouth-laugh-lines-in': .4, 'chin/chin-height-incr': .3},
        {'head/head-diamond': .5, 'nose/nose-curve-concave': .6, 'mouth/mouth-upperlip-volume-incr': .5, 'mouth/mouth-lowerlip-volume-incr': .5, 'cheek/?-cheek-bones-incr': .8, 'eyes/?-eye-trans-out': .4, 'eyes/?-eye-corner1-up': .5},
        {'head/head-square': .4, 'nose/nose-width2-incr': .5, 'chin/chin-cleft-incr': .5, 'mouth/mouth-scale-horiz-incr': .5, 'eyebrows/eyebrows-trans-down': .4, 'eyes/?-eye-scale-decr': .2, 'head/head-fat-incr': .2},
    ],
}

# ---------------------------------------------------------------- rig
SKEL = json.load(open(DATA + '/rigs/default.mhskel')); WGT = json.load(open(DATA + '/rigs/default_weights.mhw'))['weights']
BONES = ['hips', 'spine', 'spine2', 'chest', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot')]
PARENT = dict(hips=None, spine='hips', spine2='spine', chest='spine2', neck='chest', head='neck')
for s in 'LR': PARENT.update({'clav' + s: 'chest', 'arm' + s: 'clav' + s, 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s})
HEADJ = dict(hips='spine05', spine='spine04', spine2='spine03', chest='spine02', neck='neck01', head='head')
for s in 'LR': HEADJ.update({'clav' + s: 'clavicle.' + s, 'arm' + s: 'upperarm01.' + s, 'fore' + s: 'lowerarm01.' + s, 'hand' + s: 'wrist.' + s, 'thigh' + s: 'upperleg01.' + s, 'shin' + s: 'lowerleg01.' + s, 'foot' + s: 'foot.' + s})
def reduce(b):
    p = b.split('.'); s = p[1] if len(p) > 1 else ''; n = p[0]
    if n in ('root', 'pelvis'): return 'hips'
    if n in ('spine05', 'spine04'): return 'spine'
    if n == 'spine03': return 'spine2'
    if n in ('spine02', 'spine01', 'breast'): return 'chest'
    if n.startswith('neck'): return 'neck'
    if n in ('clavicle', 'shoulder01'): return 'clav' + s
    if n.startswith('upperarm'): return 'arm' + s
    if n.startswith('lowerarm'): return 'fore' + s
    if n.startswith(('wrist', 'finger', 'metacarpal')): return 'hand' + s
    if n.startswith('upperleg'): return 'thigh' + s
    if n.startswith('lowerleg'): return 'shin' + s
    if n.startswith(('foot', 'toe')): return 'foot' + s
    return 'head'
W = np.zeros((len(V0), len(BONES)))
for b, lst in WGT.items():
    k = BONES.index(reduce(b))
    for i, w in lst: W[i, k] += w
W[W.sum(1) == 0, BONES.index('head')] = 1
W /= W.sum(1, keepdims=True)

def joint(v, b, end='head'): return v[SKEL['joints'][SKEL['bones'][b][end]]].mean(0)
def rot(axis, a):
    x, y, z = axis / np.linalg.norm(axis); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])

def fists(v):
    """Curl the fingers around a pole handle with the full finger rig, then keep the hand as one rigid part."""
    v = v.copy(); grip = {}
    for s in 'LR':
        wr = joint(v, 'wrist.' + s); mid = joint(v, 'finger3-1.' + s); idx = joint(v, 'finger2-1.' + s); pin = joint(v, 'finger5-1.' + s)
        d = (mid - wr) / np.linalg.norm(mid - wr); across = (pin - idx); across -= d * across.dot(d); across /= np.linalg.norm(across)
        out = v.copy(); sg = 1 if s == 'L' else -1
        for f in range(1, 6):
            names = [f'finger{f}-{k}.{s}' for k in (1, 2, 3)]
            M = np.eye(3); t = np.zeros(3); acc_w = []
            for k, n in enumerate(names):
                pivot = joint(v, n); piv_now = M @ pivot + t
                if f == 1: ax, an = (across * .55 + d * .85), sg * (-.62 if k else -.62)
                else: ax, an = across, sg * (1.12, 1.45, .95)[k] * (1 - .03 * f)
                R = rot(ax, an * (1 if f > 1 else 1)); M2 = R @ M if k == 0 else rot(M @ ax, an) @ M
                t = piv_now - M2 @ pivot; M = M2; acc_w.append((n, M.copy(), t.copy()))
            for n, M_, t_ in acc_w:
                for i, w in WGT[n]: out[i] += w * (M_ @ v[i] + t_ - v[i])
        v = out
        hand = [i for i, w in WGT['finger3-2.' + s]]; pal = joint(v, 'finger3-1.' + s)
        c = v[hand].mean(0) * .5 + pal * .5; grip[s] = (c, across)
    return v, grip

# ---------------------------------------------------------------- mesh helpers
def tri_mesh(faces, corner_uv=True):
    """OBJ quads with uv -> unique (vertex, uv) pairs and triangles."""
    keys, idx = {}, []
    for f in faces:
        q = [keys.setdefault((a - 1, b - 1), len(keys)) for a, b in f]
        idx += [[q[0], q[1], q[2]]] + ([[q[0], q[2], q[3]]] if len(q) == 4 else [])
    ks = np.array(list(keys)); return ks[:, 0], VT[ks[:, 1]], np.array(idx)
def normals(p, idx, weld=None):
    n = np.zeros_like(p); a, b, c = p[idx[:, 0]], p[idx[:, 1]], p[idx[:, 2]]; fn = np.cross(b - a, c - a)
    for k in range(3): np.add.at(n, idx[:, k], fn)
    if weld is None: _, weld = np.unique(np.round(p * 5000).astype(int), axis=0, return_inverse=True); weld = weld.reshape(-1)
    m = np.zeros((weld.max() + 1, 3)); np.add.at(m, weld, n); n = m[weld]
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def laplace(p, idx, it, lam=.5, keep=None):
    _, w = np.unique(np.round(p * 5000).astype(int), axis=0, return_inverse=True); w = w.reshape(-1); m = w.max() + 1
    q = np.zeros((m, 3)); q[w] = p; e = np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]); e = np.unique(np.sort(w[e], 1), axis=0); e = e[e[:, 0] != e[:, 1]]
    deg = np.bincount(e.ravel(), minlength=m)[:, None]
    k = np.ones((m, 1)) if keep is None else (1 - np.maximum.reduceat(keep[np.argsort(w, kind='stable')], np.r_[0, np.flatnonzero(np.diff(np.sort(w))) + 1]))[:, None]
    for _ in range(it):
        s = np.zeros((m, 3)); np.add.at(s, e[:, 0], q[e[:, 1]]); np.add.at(s, e[:, 1], q[e[:, 0]]); q += lam * k * (s / np.maximum(deg, 1) - q)
    return q[w]
def top4(w):
    j = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, j, 1); q /= q.sum(1, keepdims=True)
    r = np.round(q * 255); r[:, 0] += 255 - r.sum(1); return j, r / 255
def decimate(p, idx, uv, attrs, ratio):
    """Blender collapse decimation; attributes are re-sampled from the nearest source surface point."""
    me = bpy.data.meshes.new('d'); me.from_pydata(p.tolist(), [], idx.tolist()); 
    ob = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(ob)
    if uv is not None:
        l = me.uv_layers.new(name='u'); l.data.foreach_set('uv', uv[idx.ravel()].astype('f').ravel())
    bpy.context.view_layer.objects.active = ob
    w = ob.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-5
    m = ob.modifiers.new('m', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    co = np.zeros(len(ev.vertices) * 3, 'f'); ev.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float)
    li = np.zeros(len(ev.loops), 'i'); ev.loops.foreach_get('vertex_index', li)
    if uv is not None:
        lu = np.zeros(len(ev.loops) * 2, 'f'); ev.uv_layers[0].data.foreach_get('uv', lu); lu = lu.reshape(-1, 2)
        k, inv = np.unique(np.c_[li, np.round(lu * 4096)], axis=0, return_inverse=True); inv = inv.reshape(-1)
        P2 = co[k[:, 0].astype(int)]; U2 = np.zeros((len(k), 2)); U2[inv] = lu; I2 = inv.reshape(-1, 3)
    else: P2, U2, I2 = co, None, li.reshape(-1, 3)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    d, near = cKDTree(p).query(P2, k=3); wt = 1 / np.maximum(d, 1e-6) ** 2; wt /= wt.sum(1, keepdims=True)
    return P2, I2, U2, [np.einsum('ij,ij...->i...', wt, a[near]) for a in attrs]
def grid(rows, cols, closed=False, flip=False):
    q = []
    for r in range(rows - 1):
        for c in range(cols if closed else cols - 1):
            a, b = r * cols + c, r * cols + (c + 1) % cols; d, e = a + cols, b + cols
            q += [[a, d, b], [b, d, e]] if not flip else [[a, b, d], [b, e, d]]
    return np.array(q)

# collar ring: centre z, half width, half depth, lower and upper edge (src/render/athlete/assets.ts uses the same ring)
COLLAR = {'m': (.034, .0705, .068, 1.572, 1.62), 'w': (.029, .061, .065, 1.42, 1.466)}
def tuck(p, gen, cloth=False):
    """Skin and cloth behind the collar stay inside of it."""
    z, rx, rz, y0, y1 = COLLAR[gen]; q = p.copy(); far = np.hypot(p[:, 0] / rx, (p[:, 2] - z) / rz); k = np.clip((y1 - .007 - p[:, 1]) / .007, 0, 1) * (np.abs(p[:, 0]) < .09)
    if cloth: k *= np.clip((p[:, 1] - y0 - .002) / .006, 0, 1) * np.where(p[:, 2] > z + .03, 1, np.clip((1.45 - far) / .2, 0, 1))
    s = 1 + k * (np.minimum(1, .93 / np.maximum(far, 1e-6)) - 1); q[:, 0] = p[:, 0] * s; q[:, 2] = z + (p[:, 2] - z) * s; return q
SUIT_M = []
def lookup(have, want): o = np.argsort(have, kind='stable'); return o[np.clip(np.searchsorted(have[o], want), 0, len(o) - 1)]
def below_hair(p, d):
    """Face shapes change the face only: skull and neck keep their place, so hair, helmets and collars fit everybody."""
    c = np.array([0, p[:, 1].max() - .115, .045]); q = p - c; a = np.arctan2(q[:, 0], q[:, 2]); e = np.arcsin(q[:, 1] / np.linalg.norm(q, axis=1)); up = e - H_.hairline(a); d = d - d[up > .35].mean(0)
    return d * (1 - np.clip((up + .22) / .30, 0, 1))[:, None] * np.clip((p[:, 1] - p[:, 1].max() + .245) / .03, 0, 1)[:, None]
def teeth(p, open_):
    """Upper row behind the lips. uv.x counts the teeth."""
    mid = (np.abs(p[:, 0]) < .004) & (p[:, 2] > p[:, 2].max() - .02); o = np.linalg.norm(open_, axis=1); low = p[mid & (o > .3 * o[mid].max())]; y, z = low[:, 1].max(), low[:, 2].max() - .0165
    t = np.linspace(-1.25, 1.25, 17); rows = [np.stack([.0245 * np.sin(t), np.full(17, y + dy), z - .024 * (1 - np.cos(t)) + dz], 1) for dy, dz in ((.0115, -.001), (.005, .0008), (.0012, 0))]
    return np.concatenate(rows), grid(3, 17, False, True), np.concatenate([np.stack([(t / 2.5 + .5) * 12, np.full(17, v)], 1) for v in (0, .6, 1)])

class Part:
    """Accumulates gear pieces with a palette id per vertex."""
    def __init__(s): s.p, s.i, s.w, s.m, s.u, s.n = [], [], [], [], [], 0
    def add(s, p, idx, w, mat, uv=None):
        s.p.append(p); s.i.append(idx + s.n); s.n += len(p)
        if isinstance(w, str): q = np.zeros((len(p), len(BONES))); q[:, BONES.index(w)] = 1; w = q
        s.w.append(w); s.m.append(np.full(len(p), mat) if np.isscalar(mat) else mat); s.u.append(np.zeros((len(p), 2)) if uv is None else uv)
    def done(s): return np.concatenate(s.p), np.concatenate(s.i), np.concatenate(s.w), np.concatenate(s.m), np.concatenate(s.u)

# palette ids shared with src/render/athlete/materials.ts
SKIN, SUIT, GLOVE, BOOT, SOLE, HELMET, FRAME, LENS, STRAP, HAIR, EYEW, IRIS, PUPIL, HAT, SUIT2, SUIT3 = range(16)

def build(gen):
    base = shape(BODY[gen]); base, grip = fists(base)
    foot = min(base[SKEL['joints'][SKEL['bones']['foot.L']['tail']]].mean(0)[1], 0)
    body_ids = np.unique(np.array([a for f in F['body'] for a, _ in f]) - 1); floor = base[body_ids, 1].min()
    S = .1; mv = lambda v: (v - [0, floor, 0]) * S
    B = mv(base); J = {b: mv(joint(base, HEADJ[b])) for b in BONES}
    J['hips'] = (J['thighL'] + J['thighR']) / 2 + [0, .03, 0]
    bones = [(b, -1 if PARENT[b] is None else BONES.index(PARENT[b]), J[b]) for b in BONES]
    morph_full = [('face%d' % (i + 1), (mv(shape({**BODY[gen], **{k: v + BODY[gen].get(k, 0) for k, v in f.items()}})) - mv(shape(BODY[gen])))) for i, f in enumerate(FACES[gen])]
    moves = [(n, move(m) * S) for n, m in MOVES.items()]
    st = mv(shape({**BODY[gen], **{k: v + BODY[gen].get(k, 0) for k, v in STOCKY[gen].items()}})) - mv(shape(BODY[gen]))
    st[:, 1] = 0
    dom = W.argmax(1); hd = BONES.index('head'); nk = BONES.index('neck')
    y_collar = J['neck'][1] + .035
    # face classification
    reg = {'head': [], 'suit': [], 'gloveL': [], 'gloveR': []}
    seam_y = lambda z: y_collar - np.minimum(.020, .62 * np.maximum(0, z - J['neck'][2] - .012))
    for f in F['body']:
        vs = [a - 1 for a, _ in f]; c = B[vs].mean(0); d = np.bincount(dom[vs], minlength=len(BONES)).argmax(); n = BONES[d]
        cut = seam_y(c[2]); near_neck = n in ('head', 'neck', 'chest', 'clavL', 'clavR') and abs(c[0]) < .16
        if near_neck and c[1] > cut - .034: reg['head'].append(f)      # the skin runs on under the collar
        if near_neck and c[1] > cut: pass
        elif n.startswith('hand'): reg['glove' + n[-1]].append(f)
        elif n.startswith('foot') and c[1] < .1: pass
        else: reg['suit'].append(f)
    G = Glb(); skin = G.skeleton(bones); mats = {n: G.material(n) for n in ('head', 'suit', 'gear', 'bib', 'lod')}
    def emit(name, p, idx, w, uv, mat, mid=None, morphs=None, nrm=None):
        j, q = top4(w); n = normals(p, idx) if nrm is None else nrm
        # wind outward
        ex = {} if mid is None else {'_MATID': mid.astype('uint8')}
        m = G.mesh('m_' + name, p, n, idx, uv, j, q, ex, morphs, mats[mat]); G.node(name='m_' + name, mesh=m, skin=skin)
        print(f'  {gen} {name}: {len(p)} v {len(idx)} t')

    # ---- head: drop the mouth cavity, decimate, re-project morphs
    vi, uv, idx = tri_mesh(reg['head']); p = B[vi]
    P, I, U, at = decimate(p, idx, uv, [W[vi]] + [d[vi] for _, d in morph_full + moves] + [normals(p, idx)], .82); inside = 1 - U[:, 1] > .858; U = headuv.pack(U)
    P = tuck(P - at[-1] * np.clip((seam_y(P[:, 2]) - P[:, 1]) / .012, 0, 1)[:, None] * .004, gen)
    headmorph = [(n, d if n in MOVES else below_hair(P, d)) for (n, _), d in zip(morph_full + moves, at[1:-1])]
    # eyes: spheres with iris and pupil rings
    part = Part(); part.add(P, I, at[0], np.where(inside, BOOT, SKIN), U); centres = []
    for s in 'LR':
        eg = np.unique(np.array([a for f in F['helper-%s-eye' % s.lower()] for a, _ in f]) - 1); ev = B[eg]; c = (ev.max(0) + ev.min(0)) / 2; r = (ev.max(0) - ev.min(0)).max() / 2 * .985; centres.append(c)
        rows, cols = 12, 18; ang = np.array([0, 9, 14, 14.01, 20, 28, 28.01, 40, 60, 80, 100, 130]) * np.pi / 180
        th = np.arange(cols) / cols * 2 * np.pi
        pp = np.array([[c[0] + r * np.sin(a) * np.cos(t), c[1] + r * np.sin(a) * np.sin(t), c[2] + r * np.cos(a) * (1.02 if a < .5 else 1)] for a in ang for t in th])
        mt = np.repeat([PUPIL] * 3 + [IRIS] * 3 + [EYEW] * 6, cols); part.add(pp, grid(rows, cols, True), 'head', mt)
    ball = sum(map(len, part.p)) - len(P); tp, ti, tu = teeth(P, dict(headmorph)['open']); part.add(tp, ti, 'head', SOLE, tu); lash = []
    for s in 'lr':
        for k, reach in (('2', .46), ('1', .24)):
            q = [[a - 1 for a, _ in f] for f in F[f'helper-{s}-eyelashes-{k}']]; ids, inv = np.unique(np.array(q), return_inverse=True); q = inv.reshape(-1, 4); lp_ = B[ids]; d_, near = cKDTree(P).query(lp_); d_ = np.linalg.norm(P[near] - lp_, axis=1); cx = B[np.unique(np.array([a for f in F['helper-%s-eye' % s] for a, _ in f]) - 1)].mean(0); lu = np.c_[(lp_[:, 0] - cx[0]) / .03 + .5 + (k == '1') * 2, np.clip(d_ / max(d_.max(), 1e-6), 0, 1)]; lp_ = P[near] + (lp_ - P[near]) * reach + [0, 0, .0004]; part.add(lp_, np.concatenate([q[:, :3], q[:, [0, 2, 3]]]), 'head', STRAP, lu); lash.append(near)
    hp, hi, hw, hm, hu = part.done(); lash = np.concatenate(lash); eye_shift = lambda n, d: np.zeros((ball, 3)) if n in MOVES else np.concatenate([np.tile(d[np.linalg.norm(P - pc, axis=1) < .019].mean(0) * [1, 1, .8], (ball // 2, 1)) for pc in centres])
    nr = normals(hp, hi); nr[:len(P)] = at[-1] / np.linalg.norm(at[-1], axis=1, keepdims=True)
    lips = np.linalg.norm(P - tp.mean(0) - [0, .004, .012], axis=1) < .016
    emit('head', hp, hi, hw, hu, 'head', hm, [(n, np.r_[d, eye_shift(n, d), np.zeros((len(tp), 3)) if n in MOVES else np.tile(d[lips].mean(0), (len(tp), 1)), d[lash]]) for n, d in headmorph], nr)

    # ---- suit: smooth the anatomy, cloth offset, loose jump cut as morph
    vi, uv, idx = tri_mesh(reg['suit']); p = B[vi]; w = W[vi]
    edge = np.zeros(len(p)); y = p[:, 1]
    torso = np.isin(dom[vi], [BONES.index(b) for b in ('hips', 'spine', 'spine2', 'chest')]).astype(float)
    ps = laplace(p, idx, 14 if gen == 'm' else 80); p = p * (1 - .85 * torso[:, None]) + ps * .85 * torso[:, None]; p = laplace(p, idx, 2, .4)
    n = normals(p, idx); base_off = .0045
    limb = lambda a, b: np.clip(np.einsum('ij,j->i', p - J[a], J[b] - J[a]) / np.dot(J[b] - J[a], J[b] - J[a]), 0, 1)
    loose = np.full(len(p), .016)
    for s in 'LR':
        k = np.isin(dom[vi], [BONES.index('thigh' + s)]); loose[k] = .02; k = dom[vi] == BONES.index('shin' + s); loose[k] = .02 * (1 - .8 * np.clip((.25 - y[k]) / .15, 0, 1))
        k = dom[vi] == BONES.index('arm' + s); loose[k] = .018; k = dom[vi] == BONES.index('fore' + s); loose[k] = .015
    loose *= np.clip((y_collar + .02 - y) / .08, .15, 1)
    ph = p * [38, 55, 38]; wrinkle = np.sin(ph[:, 0] + 2.1 * np.sin(ph[:, 1] * .6)) * np.sin(ph[:, 1] + 1.3 * np.sin(ph[:, 2])) * .0035
    loose = laplace(np.c_[loose, loose, loose] + 0, idx, 0)[:, 0]
    ld = laplace(p + n * (loose + wrinkle)[:, None], idx, 1, .3) - p
    P1 = tuck(p + n * base_off, gen, True); free = field.cuffs(p, J); ld *= free
    if gen == 'm': SUIT_M[:] = [vi, P1]
    else: P1 = SUIT_M[1][lookup(SUIT_M[0], vi)] + field.slide(P1, idx, normals(P1, idx), P1 - SUIT_M[1][lookup(SUIT_M[0], vi)], 24)      # the prints are painted on the man
    emit('suit', P1, idx, w, uv, 'suit', None, [('loose', ld), ('stocky', st[vi] * .9 * free)])
    suitfull = (P1, idx, w, uv, ld)

    # ---- bib: vest around the chest, own uv (u = angle, v = height)
    cb, sb = BONES.index('chest'), BONES.index('spine2')
    y0, y1 = J['spine2'][1] - .035, J['neck'][1] - .005; rows, cols = 13, 44; tor = P1[torso > 0]; tw = w[torso > 0]; tn = n[torso > 0]
    arm_r = abs(J['armL'][0]); bp, bu = [], []
    tree = cKDTree(np.c_[np.arctan2(tor[:, 0], tor[:, 2] - J['chest'][2]) * .12, tor[:, 1]])
    for r in range(rows):
        for c in range(cols + 1):
            a = c / cols * 2 * np.pi - np.pi; q = r / (rows - 1); yy = y0 + (y1 - y0) * q
            side = np.exp(-((abs(a) - np.pi / 2) / .42) ** 2); yy -= side * q ** 2 * .115                  # arm holes
            yy -= (1 - side) * q ** 6 * (.045 if abs(a) < 1 else .01) * np.exp(-(min(abs(a), np.pi - abs(a)) / .5) ** 2)      # neckline
            d, k = tree.query([a * .12, yy], k=6); wt = 1 / (d + .004); wt /= wt.sum()
            rad = (wt * np.hypot(tor[k, 0], tor[k, 2] - J['chest'][2])).sum() + .012 + .02
            bp.append([np.sin(a) * rad, yy, np.cos(a) * rad + J['chest'][2]]); bu.append([a / (2 * np.pi) + .5, q])
    bp = np.array(bp); bp = bp.reshape(rows, cols + 1, 3); bp[:, -1] = bp[:, 0]; bp[..., 0] = gaussian_filter1d(gaussian_filter1d(bp[..., 0], 1.2, axis=1, mode='wrap'), .8, axis=0, mode='nearest'); bp[..., 2] = gaussian_filter1d(gaussian_filter1d(bp[..., 2], 1.2, axis=1, mode='wrap'), .8, axis=0, mode='nearest'); bp[:, -1] = bp[:, 0]; bp = bp.reshape(-1, 3)
    d, k = cKDTree(tor).query(bp, k=5); wt = 1 / (d + .002); wt /= wt.sum(1, keepdims=True); bw = np.einsum('ij,ijk->ik', wt, tw[k])
    bi = grid(rows, cols + 1, False, True)
    emit('bib', bp, bi, bw, np.array(bu), 'bib')

    # ---- head gear: radial shells around the skull
    hv = np.concatenate([B[np.unique(tri_mesh(reg['head'])[0])]] + [B[np.unique(tri_mesh(reg['head'])[0])] + d[np.unique(tri_mesh(reg['head'])[0])] * .6 for _, d in morph_full]); hv = hv[hv[:, 1] > J['head'][1] - .03]
    top = hv[:, 1].max(); C = np.array([0, top - .115, (hv[:, 2].max() + hv[:, 2].min()) / 2 - .012]); dr = hv - C; rr = np.linalg.norm(dr, axis=1); dn = dr / rr[:, None]
    NA, NE = 72, 40
    az = np.linspace(-np.pi, np.pi, NA, endpoint=False); el = np.linspace(-1.2, np.pi / 2, NE); R = np.zeros((NE, NA)); t = cKDTree(dn)
    for i, e in enumerate(el):
        for j_, a in enumerate(az):
            q = [np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)]; k = t.query_ball_point(q, .16); R[i, j_] = np.percentile(rr[k], 80) if k else np.nan
    for j_ in range(NA):
        c = R[:, j_]; ok = ~np.isnan(c); R[:, j_] = np.interp(el, el[ok], c[ok])
    Rs = gaussian_filter1d(gaussian_filter1d(R, 2.2, axis=1, mode='wrap'), 1.6, axis=0, mode='nearest')
    def rad(a, e):
        x = ((a + np.pi) / (2 * np.pi) * NA) % NA; y_ = np.clip((e + 1.2) / (np.pi / 2 + 1.2) * (NE - 1), 0, NE - 1.001); i0, j0 = int(y_), int(x) % NA; fy, fx = y_ - int(y_), x - int(x); j1 = (j0 + 1) % NA
        return (Rs[i0, j0] * (1 - fx) + Rs[i0, j1] * fx) * (1 - fy) + (Rs[i0 + 1, j0] * (1 - fx) + Rs[i0 + 1, j1] * fx) * fy
    pt = lambda a, e, r: C + r * np.array([np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)])
    sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    def shell(low, offs, cols, rows, rim, high=np.pi / 2):
        pp = []; aa = np.linspace(-np.pi, np.pi, cols, endpoint=False)
        for r in range(-1, rows):
            for a in aa:
                e0 = low(a); q = max(r, 0) / (rows - 1); e = e0 + (high - e0) * q
                pp.append(pt(a, e, rad(a, e) + (offs(a, e) if r >= 0 else offs(a, e) - rim)))
        return np.array(pp), grid(rows + 1, cols, True, True)
    def band(a0, a1, e0, e1, offs, cols, rows, round_=.0, bevel=.004, closed=False):
        pp = []
        for r in range(rows + 2):
            q = np.clip((r - 1) / (rows - 1), 0, 1)
            for c in range(cols + 2 if not closed else cols):
                u = np.clip((c - 1) / (cols - 1), 0, 1) if not closed else c / cols; a = a0 + (a1 - a0) * u
                es = e0(a) if callable(e0) else e0; ee = e1(a) if callable(e1) else e1
                k = 1 - round_ * abs(2 * u - 1) ** 6; e = (es + ee) / 2 + (ee - es) * (q - .5) * k
                edge = r in (0, rows + 1) or (not closed and c in (0, cols + 1)); pp.append(pt(a, e, offs(a, e) - (bevel if edge else 0)))
        return np.array(pp), grid(rows + 2, cols if closed else cols + 2, closed, True)
    front = lambda a: 1 - sm(.95, 1.28, abs(a))
    hel_low = lambda a: -.62 + .16 * sm(1.6, 3.1, abs(a)) + front(a) * 1.0
    hel_off = lambda a, e: .017 + .006 * np.exp(-((e - .9) / .5) ** 2) + .004 * np.cos(a * 2) ** 2 * np.exp(-((e - .5) / .3) ** 2)
    gog_r = lambda a, e: .118 + .009 * (1 - (e / .5) ** 2) - .012 * (abs(a) / 1.0) ** 2 + .012
    zmax = max(rad(a, 0.02) for a in np.linspace(-.35, .35, 9))
    gr = lambda a, e: max(zmax * .975 + .012 - .012 * abs(a) ** 2.2, rad(a, e) + .012)

    def boots(kind):
        out = []
        for s in 'LR':
            a = J['foot' + s]; sg = 1 if s == 'L' else -1; toe = mv(joint(base, 'toe2-1.' + s, 'head')); fw = np.array([0, 0, 1.0]); cx = a[0]
            L0, L1 = a[2] - .075, a[2] + .2; hgt = .27 if kind == 'jump' else .2
            rows, cols = 15, 20; pp, mm = [], []
            # shoe: cross sections from heel to toe
            for r in range(rows):
                q = r / (rows - 1); z = L0 + (L1 - L0) * q; wd = .036 + .013 * np.sin(np.clip((q - .25) / .75, 0, 1) * np.pi) ** .8 if q < .97 else .02; ht = np.interp(q, [0, .12, .35, .5, .75, .93, 1], [.085, .105, .105, .092, .068, .05, .026]); taper = np.sqrt(max(0, 1 - max(0, (q - .82) / .185) ** 2.4)) * np.sqrt(max(0, 1 - max(0, (.09 - q) / .1) ** 2.2)); wd *= max(taper, .06)
                for c in range(cols):
                    t_ = c / cols * 2 * np.pi; sx, sy = np.sin(t_), np.cos(t_); x = np.sign(sx) * abs(sx) ** .75 * wd; yy = (sy * .5 + .5) ** (1.15 if sy > 0 else .55) * ht if sy > -.98 else 0
                    pp.append([cx + x, .012 + yy, z]); mm.append(SOLE if yy < .02 else BOOT)
            out.append((np.array(pp), grid(rows, cols, True), 'foot' + s, np.array(mm)))
            # shaft: leans with the shin
            rows = 8; pp = []; top_ = J['shin' + s] * .0 + a + (J['shin' + s] - a) / np.linalg.norm(J['shin' + s] - a) * (hgt - a[1] + .03)
            for r in range(rows):
                q = r / (rows - 2) if r < rows - 1 else 1; c0 = np.array([cx, .075, a[2] - .012]) * (1 - min(q, 1)) + top_ * min(q, 1); rw = np.interp(q, [0, .3, 1], [.043, .045, .052 if kind == 'jump' else .047]); rz = np.interp(q, [0, .3, 1], [.066, .056, .058 if kind == 'jump' else .051])
                if r == rows - 1: rw -= .012; rz -= .012; c0 = c0 - [0, .012, 0]
                for c in range(cols): t_ = c / cols * 2 * np.pi; pp.append(c0 + [np.sin(t_) * rw, 0, np.cos(t_) * rz])
            wq = np.zeros((rows * cols, len(BONES))); qq = np.repeat(np.linspace(0, 1, rows), cols); wq[:, BONES.index('shin' + s)] = .15 + .75 * qq; wq[:, BONES.index('foot' + s)] = .85 - .75 * qq
            out.append((np.array(pp), grid(rows, cols, True, True), wq, BOOT))
        return out
    def gloves(ratio, puff):
        out = []
        for s in 'LR':
            vi, uv, idx = tri_mesh(reg['glove' + s]); p = B[vi]; p = laplace(p, idx, 1, .3); p = p + normals(p, idx) * puff
            P, I, U, at = decimate(p, idx, None, [W[vi]], ratio); out.append((P, I, at[0], GLOVE))
            # cuff
            a, h = J['fore' + s], J['hand' + s]; ax = (a - h) / np.linalg.norm(a - h); u_ = np.cross(ax, [0, 0, 1.0]); u_ /= np.linalg.norm(u_); v_ = np.cross(ax, u_); rows, cols = 5, 16; pp = []
            for r, (o, rr_) in enumerate([(-.012, .034), (.008, .037), (.05, .043), (.062, .044), (.06, .036)]):
                for c in range(cols): t_ = c / cols * 2 * np.pi; pp.append(h + ax * o + (u_ * np.cos(t_) * 1.08 + v_ * np.sin(t_) * .86) * rr_)
            wq = np.zeros((rows * cols, len(BONES))); wq[:, BONES.index('hand' + s)] = np.repeat([1, .7, .15, 0, 0], cols); wq[:, BONES.index('fore' + s)] = 1 - wq[:, BONES.index('hand' + s)]
            gi = grid(rows, cols, True, True); pp = np.array(pp); out.append((pp, gi, wq, STRAP))
        return out
    def collar():
        seam = B[np.intersect1d(tri_mesh(reg['head'])[0], tri_mesh(reg['suit'])[0])]; c0 = np.array([0, y_collar - .004, (seam[:, 2].max() + seam[:, 2].min()) / 2]); rows, cols = 6, 28
        used = np.unique(np.concatenate([tri_mesh(reg['head'])[0], tri_mesh(reg['suit'])[0]])); near = used[(np.abs(B[used, 1] - c0[1]) < .075) & (np.abs(B[used, 0]) < .1) & (np.abs(B[used, 2] - c0[2]) < .11)]; q = B[near] - c0; cols = 44
        polar = lambda x, z, y: np.stack([np.sin(np.arctan2(x, z)) * .06, np.cos(np.arctan2(x, z)) * .06, y], -1); tree = cKDTree(polar(q[:, 0], q[:, 2], q[:, 1])); far = np.hypot(q[:, 0], q[:, 2]); t_ = np.linspace(-np.pi, np.pi, cols, endpoint=False); pp, wq = [], []
        for up, off in ((-.030, .0045), (-.012, .0062), (.006, .0062), (.018, .0058), (.0215, .0032), (.013, -.004)):
            y = up - (.013 * np.exp(-(t_ / .75) ** 2) if up > 0 else 0) * np.ones(cols); d, k = tree.query(polar(np.sin(t_), np.cos(t_), y), 7); g = 1 / (d + .003) ** 2; g /= g.sum(1, keepdims=True)
            r = gaussian_filter1d((far[k] * g).sum(1), 1.6, mode='wrap') + off; pp += list(np.stack([c0[0] + np.sin(t_) * r, c0[1] + y, c0[2] + np.cos(t_) * r], 1)); wq += list(gaussian_filter1d((W[near[k]] * g[..., None]).sum(1), 1.6, axis=0, mode='wrap'))
        wq = np.array(wq)
        return np.array(pp), grid(rows, cols, True, True), wq, SUIT2
    def orient(p, idx, ctr):
        a, b, c = p[idx[:, 0]], p[idx[:, 1]], p[idx[:, 2]]; fn = np.cross(b - a, c - a); return idx if np.einsum('ij,ij->', fn, (a + b + c) / 3 - ctr) > 0 else idx[:, ::-1]
    def gear(kind, q):
        P_ = Part(); c1 = int(56 * q) // 2 * 2
        if kind == 'jump':
            P_.add(*shell(hel_low, hel_off, c1, max(6, int(16 * q)), .014), 'head', HELMET)
            P_.add(*band(-.98, .98, -.33, .34, lambda a, e: gr(a, e) + .012 - .004 * abs(e / .34) ** 2, max(8, int(22 * q)), max(3, int(7 * q)), .35, .02), 'head', LENS)
            if q > .6:
                for lo, hi in ((-.40, -.31), (.32, .41)): P_.add(*band(-1.06, 1.06, lo, hi, lambda a, e: gr(a, e) + .012, 22, 2, 0, .02), 'head', FRAME)
                for sg in (-1, 1): P_.add(*band(sg * 1.02 - .06, sg * 1.02 + .06, -.36, .37, lambda a, e: gr(a, e) + .011, 3, 5, 0, .02), 'head', FRAME)
            P_.add(*band(1.04, 2 * np.pi - 1.04, -.16, .16, lambda a, e: rad((a + np.pi) % (2 * np.pi) - np.pi, e) + hel_off(a, e) + .0035, max(12, int(36 * q)), 2, 0, .004), 'head', STRAP)
        else:
            P_.add(*band(-1.02, 1.02, lambda a: -.17 + .03 * abs(a), lambda a: .2 - .04 * abs(a), lambda a, e: gr(a, e) + .004, max(8, int(22 * q)), max(3, int(5 * q)), .3, .004), 'head', LENS)
            if q > .6:
                P_.add(*band(-1.05, 1.05, .165, .215, lambda a, e: gr(a, e) + .006, 22, 2, 0, .006), 'head', FRAME)
                for sg in (-1, 1): P_.add(*band(min(sg * 1.0, sg * 1.62), max(sg * 1.0, sg * 1.62), .06, .13, lambda a, e: rad(a, e) + .006, 8, 2, 0, .005), 'head', FRAME)
        P_.add(*collar())
        for b_ in boots(kind): P_.add(*b_[:3], b_[3])
        for g_ in gloves(.8 if q == 1 else .34 * q, .0022): P_.add(*g_[:3], g_[3])
        return P_
    for kind in ('jump', 'xc'):
        P_ = gear(kind, 1.0); p, i, w, m, u = P_.done(); emit('gear_' + kind, p, i, w, u, 'gear', m)
    # headwear for skiing: headband or beanie; hair for both and for the podium
    P_ = Part(); P_.add(*band(-np.pi, np.pi, lambda a: .3 - .28 * sm(.9, 2.2, abs(a)), lambda a: .86 - .22 * sm(.9, 2.4, abs(a)), lambda a, e: rad(a, e) + .008, 56, 5, 0, .006, True), 'head', HAT); p, i, w, m, u = P_.done(); emit('headband', p, i, w, u, 'gear', m)
    P_ = Part(); P_.add(*shell(lambda a: .32 - .34 * sm(.9, 2.2, abs(a)), lambda a, e: .008 + .012 * sm(.7, 1.5, e), 56, 16, .008), 'head', HAT); p, i, w, m, u = P_.done(); emit('beanie', p, i, w, u, 'gear', m)
    for n_, hn in enumerate(('crop', 'part', 'back', 'curl', 'fringe') if gen == 'm' else ('tail', 'braid', 'bun')):
        P_ = Part(); P_.add(*H_.style_mesh(hn, C, rad, n_ + 3)[:2], 'head', HAIR, H_.style_mesh(hn, C, rad, n_ + 3)[2])
        if gen == 'w': k_ = C + H_.unit(H_.KNOT) * (rad(np.pi, .34) + .012); t_ = np.arange(12) / 12 * 2 * np.pi; pp = np.array([k_ + [np.cos(b) * r_, np.sin(b) * r_ * .9, z_] for r_, z_ in ((.013, .004), (.0165, -.004), (.0165, -.012), (.013, -.018)) for b in t_]); P_.add(pp, grid(4, 12, True), 'head', STRAP)
        p, i, w, m, u = P_.done(); emit('hair_' + hn, p, i, w, u, 'gear', m)

    # ---- LODs: one merged mesh per outfit, palette ids only
    Ps, Is, Ws, Us, Ls = suitfull
    def pattern(p):
        m = np.full(len(p), SUIT); yy = p[:, 1]; m[(yy > J['chest'][1] + .07)] = SUIT2; m[yy < J['shinL'][1] + .02] = SUIT2; arm = abs(p[:, 0]) > J['armL'][0] + .1; m[arm] = SUIT; m[abs(p[:, 0]) > J['foreL'][0]] = SUIT2; return m
    for kind in ('jump', 'xc'):
        for lod, (rs, rh, q) in {'1': (.2, .18, .5), '2': (.055, .05, .28)}.items():
            P_ = Part(); src = Ps + (Ls if kind == 'jump' else 0)
            a, i, _, at = decimate(src, Is, None, [Ws], rs); P_.add(a, i, at[0], pattern(a))
            a, i, _, at = decimate(hp[:len(P)], I, None, [hw[:len(P)]], rh * 2); P_.add(a, i, at[0], SKIN)
            g_ = gear(kind, q); a, i, w, m, _ = g_.done(); ga, gi, _, gat = decimate(a, i, None, [w, np.eye(16)[m]], .55 if lod == '1' else .3); P_.add(ga, gi, gat[0], gat[1].argmax(1))
            if kind == 'xc': P_.add(*shell(lambda a: float(H_.hairline(a)), lambda a, e: .006, int(28 * q) + 8, 5, .004), 'head', HAIR)
            if kind == 'xc': b_ = band(-np.pi, np.pi, lambda a: .3 - .28 * sm(.9, 2.2, abs(a)), lambda a: 1.0, lambda a, e: rad(a, e) + .009, int(24 * q) + 6, 3, 0, .006, True); P_.add(*b_, 'head', HAT)
            rb = 1 if lod == '1' else 2
            bb = bp.reshape(rows_b := 13, 45, 3)[::3, ::4 * rb]; bwq = bw.reshape(13, 45, -1)[::3, ::4 * rb]; P_.add(bb.reshape(-1, 3), grid(bb.shape[0], bb.shape[1], False, True), bwq.reshape(-1, len(BONES)), 16)
            p, i, w, m, u = P_.done(); emit(f'lod{lod}_{kind}', p, i, w, None, 'lod', m)
    G.j['extras'] = {}
    out = f'{OUT}/athlete_{gen}.glb'; G.write(out); print(out, os.path.getsize(out) // 1024, 'KB')
    H = {s: [float(x) for x in (mv(grip[s][0]) - J['hand' + s])] for s in 'LR'}; X = {s: [float(x) for x in grip[s][1]] for s in 'LR'}
    return dict(skull=[float(x) for x in C], joints={b: [round(float(x), 4) for x in J[b]] for b in BONES}, grip=H, gripAxis=X, height=float(B[body_ids, 1].max()), collar=float(y_collar))

bpy.ops.wm.read_factory_settings(use_empty=True)
info = {g: build(g) for g in 'mw'}
json.dump(info, open(OUT + '/athlete_rig.json', 'w'), indent=0)
