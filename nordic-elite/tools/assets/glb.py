"""Minimal GLB writer: skinned meshes, custom attributes, morph targets. No external dependency besides numpy."""
import json, struct
import numpy as np

CT = {np.dtype('float32'): 5126, np.dtype('uint16'): 5123, np.dtype('uint32'): 5125, np.dtype('uint8'): 5121, np.dtype('int8'): 5120, np.dtype('int16'): 5122}
KIND = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}

class Glb:
    def __init__(self):
        self.bin = bytearray(); self.j = dict(asset=dict(version='2.0', generator='nordic-elite asset pipeline'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], skins=[])
    def acc(self, a, target=None, norm=False, minmax=False):
        a = np.ascontiguousarray(a)
        n = 1 if a.ndim == 1 else a.shape[1]
        stride = a.itemsize * n
        if target == 34962 and stride % 4:                       # vertex attributes are 4-byte aligned
            pad = 4 - stride % 4
            raw = a.view(np.uint8).reshape(len(a), stride); raw = np.concatenate([raw, np.zeros((len(a), pad), np.uint8)], 1); data = raw.tobytes(); st = stride + pad
        else: data = a.tobytes(); st = None
        while len(self.bin) % 4: self.bin.append(0)
        bv = dict(buffer=0, byteOffset=len(self.bin), byteLength=len(data))
        if target: bv['target'] = target
        if st: bv['byteStride'] = st
        self.bin += data; self.j['bufferViews'].append(bv)
        ac = dict(bufferView=len(self.j['bufferViews']) - 1, componentType=CT[a.dtype], count=len(a), type=KIND[n])
        if norm: ac['normalized'] = True
        if minmax: ac['min'] = [float(x) for x in np.atleast_1d(a.min(0))]; ac['max'] = [float(x) for x in np.atleast_1d(a.max(0))]
        self.j['accessors'].append(ac); return len(self.j['accessors']) - 1
    def material(self, name): self.j['materials'].append(dict(name=name)); return len(self.j['materials']) - 1
    def mesh(self, name, pos, nrm, idx, uv=None, joints=None, weights=None, extra=None, morphs=None, mat=None):
        at = dict(POSITION=self.acc(pos.astype('float32'), 34962, minmax=True), NORMAL=self.acc(np.clip(np.round(nrm * 127), -127, 127).astype('int8'), 34962, norm=True))
        if uv is not None: at['TEXCOORD_0'] = self.acc(uv.astype('float32'), 34962)
        if joints is not None:
            at['JOINTS_0'] = self.acc(joints.astype('uint8'), 34962); at['WEIGHTS_0'] = self.acc(np.round(weights * 255).astype('uint8'), 34962, norm=True)
        for k, v in (extra or {}).items(): at[k] = self.acc(v, 34962)
        ix = idx.reshape(-1).astype('uint16' if len(pos) < 65535 else 'uint32')
        prim = dict(attributes=at, indices=self.acc(ix, 34963))
        if mat is not None: prim['material'] = mat
        m = dict(name=name, primitives=[prim])
        if morphs:
            prim['targets'] = [dict(POSITION=self.acc(d.astype('float32'), 34962, minmax=True)) for _, d in morphs]
            m['weights'] = [0.0] * len(morphs); m['extras'] = dict(targetNames=[n for n, _ in morphs])
        self.j['meshes'].append(m); return len(self.j['meshes']) - 1
    def node(self, root=True, **k):
        self.j['nodes'].append(k); i = len(self.j['nodes']) - 1
        if root: self.j['scenes'][0]['nodes'].append(i)
        return i
    def skeleton(self, bones):
        """bones: [(name, parentIndex|-1, head xyz)]. Rest rotations are identity: bone space is parallel to model space."""
        base = len(self.j['nodes']); H = np.array([b[2] for b in bones])
        for i, (n, p, h) in enumerate(bones):
            self.j['nodes'].append(dict(name=n, translation=[float(x) for x in (H[i] - (H[p] if p >= 0 else 0))]))
        for i, (n, p, h) in enumerate(bones):
            if p >= 0: self.j['nodes'][base + p].setdefault('children', []).append(base + i)
            else: self.j['scenes'][0]['nodes'].append(base + i)
        inv = np.tile(np.eye(4), (len(bones), 1, 1)); inv[:, :3, 3] = -H
        self.j['skins'].append(dict(joints=list(range(base, base + len(bones))), skeleton=base, inverseBindMatrices=self.acc(inv.transpose(0, 2, 1).reshape(-1, 16).astype('float32'))))
        return len(self.j['skins']) - 1
    def write(self, path):
        for k in ('materials', 'skins'):
            if not self.j[k]: del self.j[k]
        self.j['buffers'] = [dict(byteLength=len(self.bin))]
        js = json.dumps(self.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        b = bytes(self.bin) + b'\0' * (-len(self.bin) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(b)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A) + js); f.write(struct.pack('<II', len(b), 0x004E4942) + b)
