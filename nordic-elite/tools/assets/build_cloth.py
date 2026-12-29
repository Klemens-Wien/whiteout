"""Real folds for the suits: the suit is cut wider than the body, falls into place in a cloth simulation and is baked into normal maps.
Usage: build_cloth.py sim <jump|xc> <public/assets> <work dir>   |   build_cloth.py bake <public/assets> <work dir>"""
import sys, os, json, struct
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pygltf_read as R
import field

CUT = dict(jump=dict(offset=.007, wide=-.10, bend=.35, tension=9, frames=34), xc=dict(offset=.0015, wide=-.028, bend=.12, tension=14, frames=26))

def raw_glb(path):
    b = bytearray(open(path, 'rb').read()); n = struct.unpack_from('<I', b, 12)[0]; return b, json.loads(b[20:20 + n]), 28 + n
def morph_view(j, mesh, name):
    m = next(m for m in j['meshes'] if m['name'] == mesh); i = m['extras']['targetNames'].index(name) if 'extras' in m else 0; a = j['accessors'][m['primitives'][0]['targets'][i]['POSITION']]; v = j['bufferViews'][a['bufferView']]; return v['byteOffset'], v.get('byteStride', 12), a['count']

def simulate(kind, out, work):
    import bpy
    from mathutils import Vector
    c = CUT[kind]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; M = R.load(out + '/models/athlete_m.glb')['suit']; p, uv, idx, nrm = M['POSITION'].astype(float), M['TEXCOORD_0'], M['indices'], M['NORMAL']
    key, weld = np.unique(np.round(p * 20000).astype(int), axis=0, return_inverse=True); weld = weld.reshape(-1); q = np.zeros((len(key), 3)); q[weld] = p; n = np.zeros_like(q); np.add.at(n, weld, nrm); n /= np.linalg.norm(n, axis=1, keepdims=True); tri = weld[idx]; ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2]); tri, loops = tri[ok], idx[ok]
    up = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1); rig = json.load(open(out + '/models/athlete_rig.json'))['m']['joints']
    def mesh(name, v, sub):
        me = bpy.data.meshes.new(name); me.from_pydata(up(v).tolist(), [], tri.tolist()); me.uv_layers.new(name='u').data.foreach_set('uv', uv[loops.ravel()].astype('f').ravel()); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        for l in range(sub): m = ob.modifiers.new('s%d' % l, 'SUBSURF'); m.levels = m.render_levels = 1; m.subdivision_type = 'SIMPLE' if l == 0 and False else 'CATMULL_CLARK'; m.uv_smooth = 'NONE'; m.boundary_smooth = 'PRESERVE_CORNERS'; bpy.ops.object.modifier_apply(modifier=m.name)
        return ob
    body = mesh('body', q - n * .004, 1); body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .0025; body.collision.cloth_friction = 6
    cloth = mesh('cloth', q + n * c['offset'], 2); me = cloth.data; co = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); y = co[:, 2]; ax = abs(co[:, 0])
    sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); hand = abs(rig['handL'][0]); arm = ax > abs(rig['armL'][0]) + .05
    pin = np.maximum(np.maximum(sm(rig['neck'][1] - .03, rig['neck'][1] + .01, y), 1 - sm(rig['footL'][1] + .07, rig['footL'][1] + .13, y)), np.where(arm, sm(hand - .055, hand - .012, ax), 0)); g = cloth.vertex_groups.new(name='pin')
    for i in np.flatnonzero(pin > .02): g.add([int(i)], float(pin[i]), 'REPLACE')
    m = cloth.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 5; s.mass = .22; s.tension_stiffness = s.compression_stiffness = c['tension']; s.shear_stiffness = 4; s.bending_stiffness = c['bend']; s.tension_damping = s.compression_damping = 8; s.air_damping = 2; s.vertex_group_mass = 'pin'; s.shrink_min = c['wide']; m.collision_settings.collision_quality = 2; m.collision_settings.distance_min = .002; m.collision_settings.use_self_collision = False; m.point_cache.frame_end = c['frames']
    for f in range(1, c['frames'] + 1): sc.frame_set(f); print(kind, f, flush=True) if f % 8 == 0 else None
    ev = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); v = np.zeros(len(ev.vertices) * 3, 'f'); ev.vertices.foreach_get('co', v); v = v.reshape(-1, 3); L = np.zeros(len(ev.loops), 'i'); ev.loops.foreach_get('vertex_index', L); U = np.zeros(len(ev.loops) * 2, 'f'); ev.uv_layers[0].data.foreach_get('uv', U); T = np.zeros(len(ev.loop_triangles) * 3, 'i'); ev.loop_triangles.foreach_get('loops', T)
    down = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); np.savez(f'{work}/cloth_{kind}.npz', v=down(v), start=down(co), loop=L, uv=U.reshape(-1, 2), tri=T.reshape(-1, 3), weld=weld, rest=p); print(kind, len(v), 'moved', np.abs(v - co).max(), flush=True)

def raster(uv, tri, attr, n):
    import numba as nb
    @nb.njit(cache=False)
    def go(q, tri, attr, n, out, hit):
        for k in range(len(tri)):
            a, b, c = q[tri[k, 0]], q[tri[k, 1]], q[tri[k, 2]]; det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(det) < 1e-12: continue
            for y in range(max(0, int(min(a[1], b[1], c[1])) - 1), min(n, int(max(a[1], b[1], c[1])) + 3)):
                for x in range(max(0, int(min(a[0], b[0], c[0])) - 1), min(n, int(max(a[0], b[0], c[0])) + 3)):
                    l0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det; l1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det; l2 = 1 - l0 - l1; e = min(l0, l1, l2)
                    if e > -.35 and (e > -.001 or not hit[y, x]):
                        for m in range(attr.shape[1]): out[y, x, m] = l0 * attr[tri[k, 0], m] + l1 * attr[tri[k, 1], m] + l2 * attr[tri[k, 2], m]
                        if e > -.001: hit[y, x] = True
        return out, hit
    q = np.c_[uv[:, 0] * n, (1 - uv[:, 1]) * n] - .5; return go(q.astype('f8'), tri.astype('i8'), attr.astype('f8'), n, np.zeros((n, n, attr.shape[1])), np.zeros((n, n), np.bool_))

def bake(out, work, N=1024):
    from PIL import Image
    from scipy.spatial import cKDTree
    from scipy.ndimage import gaussian_filter, distance_transform_edt
    M = R.load(out + '/models/athlete_m.glb')['suit']; p, uv, idx, nrm = M['POSITION'].astype(float), M['TEXCOORD_0'].astype(float), M['indices'], M['NORMAL'].astype(float); e1, e2 = p[idx[:, 1]] - p[idx[:, 0]], p[idx[:, 2]] - p[idx[:, 0]]; d1, d2 = uv[idx[:, 1]] - uv[idx[:, 0]], uv[idx[:, 2]] - uv[idx[:, 0]]; r = 1 / np.where(abs(d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]) < 1e-12, 1e-12, d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]); tan = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) * r[:, None]; Tn = np.zeros_like(p); hand = np.zeros((len(p), 1)); [np.add.at(hand, idx[:, k], np.sign(r)[:, None]) for k in range(3)]; hand = np.sign(hand); print('mirrored', (hand < 0).mean().round(3))
    for k in range(3): np.add.at(Tn, idx[:, k], tan / np.maximum(np.linalg.norm(tan, axis=1, keepdims=True), 1e-9))
    base, hit = raster(uv, idx, np.c_[p, nrm, Tn, hand], N); unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9); Nn = unit(base[..., 3:6]); Tt = unit(base[..., 6:9] - Nn * (base[..., 6:9] * Nn).sum(-1, keepdims=True)); Bt = np.cross(Nn, Tt) * np.where(base[..., 9:10] < 0, -1, 1); near = distance_transform_edt(~hit, return_distances=False, return_indices=True)
    old = np.asarray(Image.open(out + '/textures/suit_normal.webp').convert('RGB')).astype(float) / 127.5 - 1
    for kind in CUT:
        z = np.load(f'{work}/cloth_{kind}.npz'); v, L, tri = z['v'].astype(float), z['loop'], z['tri']; f = L[tri]; fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); vn = np.zeros_like(v)
        for k in range(3): np.add.at(vn, f[:, k], fn)
        vn = unit(vn); hi, hh = raster(z['uv'].astype(float), tri, np.c_[v, vn][L], N); w = unit(hi[..., 3:6]); lift = ((hi[..., :3] - base[..., :3]) * Nn).sum(-1); lift[~hit] = 0; k = hit.astype(float); blur = lambda a, s: gaussian_filter(a * k, s) / np.maximum(gaussian_filter(k, s), .05); cav = np.clip(.72 + (lift - blur(lift, 14)) / .010, 0, 1); cav = blur(cav, 1.2)
        nx, ny = (w * Tt).sum(-1), (w * Bt).sum(-1); g = (.55 if kind == 'jump' else .75); nx, ny = nx * 1.15 + old[..., 0] * g, ny * 1.15 + old[..., 1] * g; im = np.stack([nx * .5 + .5, ny * .5 + .5, cav], -1); im = im[near[0], near[1]]; Image.fromarray((np.clip(im, 0, 1) * 255).round().astype('uint8')).save(f'{out}/textures/suit_{kind}_folds.webp', quality=88, method=6); print(kind, 'tilt', np.hypot(nx, ny)[hit].mean().round(3), 'lift mm', (np.percentile(lift[hit], [2, 50, 98]) * 1000).round(1))
        if kind == 'jump':
            b, j, o = raw_glb(out + '/models/athlete_m.glb'); at, st, n = morph_view(j, 'm_suit', 'loose'); same = z['weld'][cKDTree(z['rest']).query(p)[1]]; d = field.slide(p, idx, nrm, z['v'][same] - p, 24) * field.cuffs(p, json.load(open(out + '/models/athlete_rig.json'))['m']['joints']); print('shape change mm', (np.percentile(np.linalg.norm(d, axis=1), [50, 98]) * 1000).round(1), n == len(p))
            for i in range(n): struct.pack_into('<3f', b, o + at + i * st, *d[i])
            open(out + '/models/athlete_m.glb', 'wb').write(b)

if sys.argv[1] == 'sim': simulate(*sys.argv[2:5])
else: bake(*sys.argv[2:4])
