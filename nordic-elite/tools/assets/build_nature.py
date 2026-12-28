"""Snow, rock, mountains (hydraulic erosion) and trees (branch cards + baked impostors). Usage: build_nature.py <out> [part...]"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
sys.path.insert(0, os.path.dirname(__file__))
OUT = sys.argv[1]; PARTS = sys.argv[2:] or ['tex', 'mountains', 'trees']
os.makedirs(OUT + '/textures', exist_ok=True)
rng = np.random.default_rng(11)
save = lambda a, n, q=88, **k: Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('uint8')).save(f'{OUT}/textures/{n}.webp', quality=q, method=6, **k)

def spec(n, beta, lo=0, hi=1e9, seed=0, aniso=(1, 1)):
    """Tileable power-law noise."""
    r = np.random.default_rng(seed); fx = np.fft.fftfreq(n)[None] * n * aniso[0]; fy = np.fft.fftfreq(n)[:, None] * n * aniso[1]; f = np.hypot(fx, fy); f[0, 0] = 1
    a = f ** (-beta / 2) * ((f >= lo) & (f <= hi)); a[0, 0] = 0; v = np.real(np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * a)); return (v - v.mean()) / v.std()
def nrm(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, 1 / l], -1)

if 'tex' in PARTS:
    n = 512
    h = .75 * spec(n, 3.2, 2, 40, 1) + .3 * spec(n, 2.0, 12, 200, 2) + .35 * np.maximum(0, spec(n, 3.4, 3, 22, 3, (1, 3.2))) ; N = nrm(h, .55); N[..., 2] = np.clip(h * .16 + .5, 0, 1); save(N, 'snow_detail', 90)
    r = np.abs(spec(n, 2.6, 2, 60, 5, (1, .45))); r2 = np.abs(spec(n, 2.4, 6, 160, 6)); h = -(1.3 * np.minimum(r, .8) + .5 * np.minimum(r2, .8)) + .5 * spec(n, 3, 2, 30, 7); N = nrm(gaussian_filter(h, .7, mode='wrap'), 1.1); N[..., 2] = np.clip((h - h.min()) / (h.max() - h.min()), 0, 1); save(N, 'rock_detail', 90)
    print('tex ok')

# ------------------------------------------------------------------ mountains: 14 km square, metres, uint16 in RG
def fbm(n, oct_, seed, ridge=0.0, warp=0.0, base=2.0, gain=.5, sharp=1.0):
    r = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n] / n
    def vn(x, y, f, k):
        g = np.random.default_rng(seed * 97 + k).random((int(f) + 3, int(f) + 3)) * 2 - 1; return map_coordinates(g, [y * f + 1, x * f + 1], order=3, mode='nearest')
    if warp: x, y = x + warp * vn(x, y, base * 1.3, 90), y + warp * vn(x, y, base * 1.3, 91)
    v = np.zeros((n, n)); a = 1.0; f = base; prev = 1.0
    for k in range(oct_):
        s = vn(np.clip(x, -.1, 1.1), np.clip(y, -.1, 1.1), f, k)
        if ridge: s = np.clip(1 - np.abs(s) * 1.6, 0, 1) ** (1 + sharp); s = s * prev; prev = np.clip(s * 1.6, 0, 1)
        v += a * s; a *= gain; f *= 2.03
    return v
def fluvial(h0, uplift, cell, it, K, dt, kd, smax, seed):
    """Stream power erosion on a D8 graph with an implicit solver (method of Braun & Willett 2013), hillslope diffusion and a slope limit."""
    import numba as nb
    @nb.njit(cache=False)
    def run(h, U, cell, it, K, dt, kd, smax, jit):
        n = h.shape[0]; N = n * n; h = h.copy().ravel(); U = U.ravel(); rec = np.zeros(N, nb.int32); ln = np.ones(N); nd = np.zeros(N + 1, nb.int32); don = np.zeros(N, nb.int32); stack = np.zeros(N, nb.int32); A = np.ones(N)
        for t in range(it):
            for i in range(N):
                y = i // n; x = i % n; rec[i] = i; best = 0.0
                if U[i] <= 0: continue
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if (dx == 0 and dy == 0) or x + dx < 0 or x + dx >= n or y + dy < 0 or y + dy >= n: continue
                        j = i + dy * n + dx; l = cell * (1.41421356 if dx and dy else 1.0); s = (h[i] - h[j]) / l * jit[(i * 7 + dy * 3 + dx + t * 131) % N]
                        if s > best: best = s; rec[i] = j; ln[i] = l
            nd[:] = 0
            for i in range(N): nd[rec[i] + 1] += 1
            for i in range(N): nd[i + 1] += nd[i]
            fill = nd[:-1].copy()
            for i in range(N): r = rec[i]; don[fill[r]] = i; fill[r] += 1
            k = 0; st = np.zeros(N, nb.int32)
            for b in range(N):
                if rec[b] != b: continue
                sp = 1; st[0] = b
                while sp:
                    sp -= 1; c = st[sp]; stack[k] = c; k += 1
                    for q in range(nd[c], nd[c + 1]):
                        d = don[q]
                        if d != c: st[sp] = d; sp += 1
            A[:] = cell * cell
            for q in range(N - 1, -1, -1):
                i = stack[q]
                if rec[i] != i: A[rec[i]] += A[i]
            for q in range(N):
                i = stack[q]; r = rec[i]
                if r == i:
                    y = i // n; x = i % n
                    if U[i] <= 0: continue
                    m = 1e9                                                    # pit: fill towards the lowest neighbour
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            if (dx or dy) and 0 <= x + dx < n and 0 <= y + dy < n: m = min(m, h[i + dy * n + dx])
                    h[i] = m + 0.02 * cell * jit[i]; continue
                f = K * dt * A[i] ** 0.5 / ln[i]; v = (h[i] + U[i] * dt + f * h[r]) / (1 + f); h[i] = min(v, h[r] + smax[i] * ln[i])
            g = h.copy()
            for y in range(1, n - 1):
                for x in range(1, n - 1): i = y * n + x; h[i] += kd * (g[i - 1] + g[i + 1] + g[i - n] + g[i + n] - 4 * g[i])
        return h.reshape((n, n)), A.reshape((n, n))
    r = np.random.default_rng(seed); return run(h0.astype('f8'), uplift.astype('f8'), cell, it, K, dt, kd, smax.astype('f8').ravel(), 1 + .25 * (r.random(h0.size) - .5))
if 'mountains' in PARTS:
    n, cell = 512, 14000 / 512; yy, xx = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; rim = np.clip((1 - np.maximum(abs(xx), abs(yy))) * 9, 0, 1)
    nz = lambda b, o, s, g=.5: (lambda v: (v - v.min()) / (v.max() - v.min()))(fbm(n, o, s, base=b, gain=g, warp=.05))
    prev = []; wob = lambda b, o, sd: fbm(n, o, sd, base=b, gain=.5)
    river = np.abs(yy + .16 * wob(1.4, 2, 9) - .02) * 7000                                                            # the venue valley runs along x through the centre
    side = np.minimum(np.abs(xx - .42 - .2 * wob(1.6, 2, 13)) + (yy > 0) * 9, np.abs(xx + .36 - .2 * wob(1.7, 2, 14)) + (yy < 0) * 9) * 7000   # two side valleys
    base = np.minimum(np.clip((river - 230) / 60, 0, 1), np.clip((side - 90) / 60, 0, 1)); wx, wy = 9 * wob(4, 3, 61), 9 * wob(4, 3, 62)
    for k, (rel, U, kd, smax, rock) in dict(                                # rel = U/K: channel steepness
        alps=(300, .35 + nz(3, 3, 21) ** 1.2 * 1.3, .02, .74 + .5 * nz(9, 3, 4), 30),
        fjell=(95, .5 + .8 * nz(2.2, 3, 33), .16, .3 + .5 * nz(5, 2, 34) ** 2, 10),
        mid=(66, .55 + .7 * nz(2.4, 3, 43), .16, .34 + .1 * nz(5, 2, 44), 4),
        karst=(250, .25 + nz(2.6, 3, 57) ** 2 * 1.9, .02, .6 + 1.2 * nz(8, 3, 58) ** 1.5, 32)).items():
        h, A = fluvial(nz(4.5, 6, 7) * rel * 3.2 * base, U * base, cell, 46, 1 / rel, 28, kd, smax, 3)
        yi, xi = np.mgrid[0:n, 0:n].astype(float); h = map_coordinates(h, [yi + wy, xi + wx], order=3, mode='nearest'); h = gaussian_filter(h, dict(fjell=1.8, mid=2.2).get(k, .35))
        gy, gx = np.gradient(h, cell); sl = np.hypot(gx, gy)
        h += rock * np.clip(sl - .3, 0, 1) * (fbm(n, 5, 77, ridge=1, base=26, gain=.6, sharp=.3) - .6) * 1.6; h = np.clip(h, 0, None); q = np.clip(h / 2400 * 65535, 0, 65535).astype(int)
        im = np.zeros((n, n, 3), 'uint8'); im[..., 0] = q >> 8; im[..., 1] = q & 255; Image.fromarray(im).save(f'{OUT}/textures/mtn_{k}.png', optimize=True); print(k, round(h.max()), 'mean', round(h.mean()), 'slope', np.percentile(sl, [50, 90, 99]).round(2), os.path.getsize(f'{OUT}/textures/mtn_{k}.png') // 1024, 'KB')
        gx, gy = np.gradient(h, cell); prev.append(np.clip(.5 + (gx * .6 + gy * .5) / np.sqrt(1 + gx ** 2 + gy ** 2), 0, 1))
    Image.fromarray((np.hstack(prev) * 255).astype('uint8')).save('/tmp/w/mtn.png')

# ------------------------------------------------------------------ trees
def branch_card(seed, snow, W=512, H=512):
    """Spruce branch seen from above: root at the bottom centre."""
    r = np.random.default_rng(seed); S = 3; im = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); sn = Image.new('L', (W * S, H * S), 0); ds = ImageDraw.Draw(sn)
    def needles(x0, y0, x1, y1, ln, dens, shade):
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); k = int(L * dens / S)
        for i in range(k):
            q = i / max(1, k); x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q; sg = 1 if i % 2 else -1; aa = a + sg * r.uniform(.45, 1.15); l = ln * r.uniform(.7, 1.1) * (1 - .35 * q); g = shade * r.uniform(.65, 1.25)
            d.line([x, y, x + math.cos(aa) * l, y + math.sin(aa) * l], fill=(int(np.clip(34 * g, 0, 255)), int(np.clip(58 * g, 0, 255)), int(np.clip(38 * g, 0, 255)), 255), width=int(1.35 * S))
        d.line([x0, y0, x1, y1], fill=(58, 44, 34, 255), width=int(2.2 * S))
        if snow:
            m = int(L / (5 * S))
            for i in range(m):
                q = i / max(1, m); 
                if r.random() < snow * (1.05 - .35 * q): x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q; rr = r.uniform(4, 11) * S * (1 - .45 * q); ds.ellipse([x - rr, y - rr * .8, x + rr, y + rr * .8], fill=255)
    cx, by, ty = W * S / 2, H * S * .985, H * S * .04; needles(cx, by, cx, ty, 15 * S, 1.5, 1)
    for i in range(15):
        q = .1 + .84 * i / 15; y = by + (ty - by) * q; ln = W * S * .46 * (math.sin(min(1, (1 - q) * 1.25 + .08) * math.pi * .5)) * r.uniform(.8, 1.05)
        for sg in (-1, 1):
            a = -math.pi / 2 + sg * r.uniform(.72, .95); x1, y1 = cx + math.cos(a) * ln, y + math.sin(a) * ln; needles(cx, y, x1, y1, 13 * S, 1.4, r.uniform(.8, 1.15))
            for j in range(int(ln / (34 * S))): t = .25 + .7 * j / max(1, int(ln / (34 * S))); sx, sy = cx + (x1 - cx) * t, y + (y1 - y) * t; b = a + (1 if j % 2 else -1) * .6; l2 = ln * .3 * (1 - t * .5); needles(sx, sy, sx + math.cos(b) * l2, sy + math.sin(b) * l2, 10 * S, 1.3, r.uniform(.8, 1.15))
    sn = np.asarray(sn.filter(ImageFilter.GaussianBlur(2.5 * S)).resize((W, H), Image.LANCZOS)) / 255.; a = np.asarray(im.resize((W, H), Image.LANCZOS)) / 255.; alpha = a[..., 3]; rgb = a[..., :3] / np.maximum(a[..., 3:4], .02) * np.minimum(1, a[..., 3:4] * 50)
    sn = np.clip((sn - .25) * 2.2, 0, 1) * np.clip(alpha * 1.6 + .25 * (sn > .55), 0, 1); hs = gaussian_filter(sn, 2.5); sh = np.clip(.88 + (np.roll(hs, 3, 0) - np.roll(hs, -3, 0)) * .5, .6, 1); rgb = rgb * (1 - sn[..., None]) + np.array([.86, .9, .96]) * sh[..., None] * sn[..., None]; alpha = np.maximum(alpha, sn)
    from scipy.ndimage import distance_transform_edt
    k = distance_transform_edt(alpha < .3, return_distances=False, return_indices=True); return np.dstack([rgb[k[0], k[1]], alpha])
if 'trees' in PARTS:
    import bpy
    cards = [branch_card(1, .75), branch_card(2, .95), branch_card(3, .45), branch_card(4, .15)]
    atlas = np.vstack([np.hstack(cards[:2]), np.hstack(cards[2:])]); Image.fromarray((np.clip(atlas, 0, 1) * 255).astype('uint8')).save(f'{OUT}/textures/spruce_branch.webp', quality=86, method=6, exact=True); Image.fromarray((np.clip(atlas, 0, 1) * 255).astype('uint8')).save('/tmp/w/atlas.png')
    def spruce(seed, H, R, whorls, per, droop, card_bias):
        """-> verts, uvs, tris, trunk flag, normals. Branch cards bend down and carry their own snow."""
        r = np.random.default_rng(seed); V, U, T, Nn = [], [], [], []
        def quadstrip(pts, uvs, nn):
            b = len(V); V.extend(pts); U.extend(uvs); Nn.extend(nn); m = len(pts) // 2
            for i in range(m - 1): a = b + i * 2; T.extend([(a, a + 1, a + 2), (a + 1, a + 3, a + 2)])
        seg = 6
        for i in range(2):
            pass
        ring = [(math.cos(k / seg * 6.283), math.sin(k / seg * 6.283)) for k in range(seg + 1)]; b = len(V)
        for y, rr in ((-.6, .019 * H), (H * .98, .002 * H)):
            for k, (c, s) in enumerate(ring): V.append((c * rr, y, s * rr)); U.append((.7499 + .0002 * k / seg, .022 + .004 * (y > 0))); Nn.append((c, 0, s))
        for k in range(seg): T.extend([(b + k, b + k + seg + 1, b + k + 1), (b + k + 1, b + k + seg + 1, b + k + seg + 2)])
        for w in range(whorls):
            q = (w + r.uniform(-.25, .25)) / whorls; q = np.clip(q, 0, 1); y = H * (.07 + .915 * (1 - (1 - q) ** 1.35)); L = R * (1 - q) ** .9 * (1 - .25 * max(0, .12 - q) / .12) + .16; n = max(4, int(round(per * (1 - .3 * q)))); off = r.uniform(0, 6.28)
            for k in range(n):
                az = off + k / n * 6.283 + r.uniform(-.25, .25); l = L * r.uniform(.8, 1.12); up = .55 * q ** 1.5 - .1 + r.uniform(-.08, .08); d = np.array([math.cos(az), 0, math.sin(az)]); sd = np.array([-math.sin(az), 0, math.cos(az)]); wd = l * .56 * r.uniform(.85, 1.15); card = int(r.choice(4, p=card_bias)); u0, v0 = (card % 2) * .5, .5 - (card // 2) * .5; roll = r.uniform(-.35, .35); pts, uv, nn = [], [], []
                for j in range(4):
                    t = j / 3; c = d * l * t + np.array([0, y + l * (up * t - droop * t * t + .10 * droop * t ** 4), 0]); wj = wd * (1 if j else .55); sdr = sd * math.cos(roll) + np.array([0, math.sin(roll), 0]); sag = np.array([0, -.16 * wj * (1 - .4 * t), 0])
                    pts += [tuple(c - sdr * wj + sag), tuple(c + sdr * wj + sag)]; uv += [(u0 + .012, v0 + .008 + .484 * t), (u0 + .488, v0 + .008 + .484 * t)]; o = d * (.35 + .5 * t) + np.array([0, .75, 0]); nn += [tuple(o - sdr * .45), tuple(o + sdr * .45)]
                quadstrip(pts, uv, nn); pts, uv, nn = [], [], []                                     # hanging twigs below the branch: half a card, vertical
                hang = l * r.uniform(.3, .46); half = r.integers(0, 2); tw = r.uniform(-.25, .25)
                for j in range(3):
                    t = .06 + .94 * j / 2; c = d * l * t + np.array([0, y + l * (up * t - droop * t * t + .10 * droop * t ** 4) + .01, 0]); dn = np.array([0, -hang * (1 - .45 * t), 0]) + sd * tw * hang + d * .1 * hang
                    pts += [tuple(c), tuple(c + dn)]; uv += [(u0 + .25, v0 + .008 + .484 * t), (u0 + (.02 if half else .48), v0 + .008 + .484 * t)]; o = d * .8 + np.array([0, .3, 0]); nn += [tuple(o), tuple(o - np.array([0, .25, 0]))]
                quadstrip(pts, uv, nn)
        return np.array(V), np.array(U), np.array(T), np.array(Nn)
    def birch(seed, H):
        """Bare birch with frost: tapered tubes, recursive."""
        r = np.random.default_rng(seed); V, T, C = [], [], []
        def tube(p, d, l, rad, depth):
            seg = 5 if depth < 2 else 3; n = max(3, int(5 - depth)); b = len(V); pp = np.array(p, float); dd = np.array(d, float); stops = []
            for i in range(n + 1):
                t = i / n; rr = rad * (1 - .75 * t); a = np.cross(dd, [.3, 1, .2]); a /= np.linalg.norm(a); c = np.cross(dd, a)
                for k in range(seg): th = k / seg * 6.283; V.append(pp + (a * math.cos(th) + c * math.sin(th)) * rr); C.append(depth)
                stops.append((pp.copy(), dd.copy(), rr)); dd = dd + r.normal(size=3) * .11 + np.array([0, (.10 if depth == 0 else -.03 * depth), 0]); dd /= np.linalg.norm(dd); pp = pp + dd * l / n
            for i in range(n):
                for k in range(seg): q, w = b + i * seg + k, b + i * seg + (k + 1) % seg; T.extend([(q, w, q + seg), (w, w + seg, q + seg)])
            if depth < 4:
                m = [22, 9, 6, 4][depth]
                for j in range(m):
                    t = r.uniform(.22 if depth == 0 else .15, .98); i = min(n, int(t * n)); sp, sd, sr = stops[i]; a = r.normal(size=3); a -= sd * a.dot(sd); a /= np.linalg.norm(a); nd = sd * .62 + a * .75 + np.array([0, .18, 0]); nd /= np.linalg.norm(nd); tube(sp + sd * r.uniform(0, l / n), nd, l * [.36, .5, .5, .5][depth] * (1.15 - .75 * t * (depth == 0)) * r.uniform(.7, 1.2), max(sr * .5, .004), depth + 1)
        tube([0, -.3, 0], [0.02, 1, 0], H, .012 * H, 0); return np.array(V), np.array(T), np.array(C)

    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.cycles.transparent_max_bounces = 24; sc.cycles.max_bounces = 3; sc.render.threads_mode = 'AUTO'
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    img = bpy.data.images.load('/tmp/w/atlas.png'); img.colorspace_settings.name = 'Non-Color'
    def mat(kind, normal):
        m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); L = t.links.new
        if kind == 'spruce': tx = t.nodes.new('ShaderNodeTexImage'); tx.image = img
        if normal:
            g = t.nodes.new('ShaderNodeNewGeometry'); vt = t.nodes.new('ShaderNodeVectorTransform'); vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'; at = t.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'nn'
            L(at.outputs['Vector'] if kind == 'spruce' else g.outputs['Normal'], vt.inputs[0]); mu = t.nodes.new('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY_ADD'; mu.inputs[1].default_value = (.5, .5, -.5); mu.inputs[2].default_value = (.5, .5, .5); L(vt.outputs[0], mu.inputs[0]); sh = t.nodes.new('ShaderNodeEmission'); L(mu.outputs[0], sh.inputs[0])
        else:
            sh = t.nodes.new('ShaderNodeBsdfDiffuse')
            if kind == 'spruce': L(tx.outputs['Color'], sh.inputs[0])
            else: at = t.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'cc'; L(at.outputs['Color'], sh.inputs[0])
        if kind == 'spruce': tr = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader'); gt = t.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .4; L(tx.outputs['Alpha'], gt.inputs[0]); L(gt.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(sh.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
        else: L(sh.outputs[0], o.inputs[0])
        return m
    MATS = {(k, n): mat(k, n) for k in ('spruce', 'birch') for n in (0, 1)}
    def render(V, T, U, attr, aname, kind, H, Wd, px=(256, 512)):
        me = bpy.data.meshes.new('t'); me.from_pydata([(a, -c, b) for a, b, c in V], [], T.tolist())
        if U is not None: me.uv_layers.new(name='u').data.foreach_set('uv', U[T.ravel()].astype('f').ravel())
        if aname == 'nn': a = me.attributes.new('nn', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.stack([attr[:, 0], -attr[:, 2], attr[:, 1]], 1).astype('f').ravel())
        else: a = me.attributes.new('cc', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', attr.astype('f').ravel())
        ob = bpy.data.objects.new('t', me); sc.collection.objects.link(ob); co.location = (0, -60, H / 2 - .02 * H); co.rotation_euler = (math.pi / 2, 0, 0); cam.ortho_scale = max(H * 1.06, Wd * px[1] / px[0]); sc.render.resolution_x, sc.render.resolution_y = px; res = []
        for n in (0, 1):
            me.materials.clear(); me.materials.append(MATS[(kind, n)]); sc.render.filepath = '/tmp/w/_r.png'; bpy.ops.render.render(write_still=True); res.append(np.asarray(Image.open('/tmp/w/_r.png')).astype(float) / 255)
        bpy.data.objects.remove(ob); return res, cam.ortho_scale
    specs = [(3, 17, 3.0, 34, 8, .5, [.2, .1, .4, .3]), (5, 21, 3.3, 40, 8, .56, [.3, .15, .35, .2]), (8, 13, 2.7, 27, 8, .4, [.15, .05, .4, .4]), (9, 19, 2.35, 38, 7, .6, [.25, .15, .35, .25])]
    alb, nor = [], []; from glb_tree import write_tree
    meta = []
    for i, s in enumerate(specs):
        V, U, T, Nn = spruce(*s); Nn = Nn / np.linalg.norm(Nn, axis=1, keepdims=True); (a, n), sc_ = render(V, T, U, Nn, 'nn', 'spruce', s[1], s[2] * 2.3); alb.append(a); nor.append(n); meta.append((s[1], sc_, len(T)))
        V, U, T, Nn = spruce(s[0], s[1], s[2] * 1.04, int(s[3] * .66), 6, s[5], s[6]); Nn = Nn / np.linalg.norm(Nn, axis=1, keepdims=True); write_tree(f'{OUT}/models/spruce_{i}.glb', V, U, T, Nn)
    for sd, H in ((2, 13), (6, 11)):
        V, T, C = birch(sd, H); r = np.random.default_rng(1); mk = (np.sin(V[:, 1] * 9 + np.sin(V[:, 0] * 40) * 2) > .72) & (C < 1); up = r.random(len(V)); c = np.where((C < 1)[:, None], np.array([[.72, .72, .7]]), np.where((C < 2)[:, None], np.array([[.36, .31, .29]]), np.array([[.62, .64, .68]]))); c[mk] = [.12, .11, .11]; c = np.c_[c, np.ones(len(c))]
        (a, n), sc_ = render(V, T, None, c, 'cc', 'birch', H * 1.05, H * .8); alb.append(a); nor.append(n); meta.append((H, sc_, len(T)))
    print(meta)
    from scipy.ndimage import distance_transform_edt
    def bleed(a, al): k = distance_transform_edt(al < .5, return_distances=False, return_indices=True); return a[k[0], k[1]]
    A = np.hstack([np.dstack([bleed(a[..., :3] / np.maximum(a[..., 3:4], .05), a[..., 3]), a[..., 3]]) for a in alb]); Nn = np.hstack([bleed(n[..., :3] / np.maximum(n[..., 3:4], .05), n[..., 3]) for n in nor])
    Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')).save(f'{OUT}/textures/trees.webp', quality=88, method=6, exact=True); save(Nn, 'trees_normal', 86); Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')).save('/tmp/w/trees.png')
