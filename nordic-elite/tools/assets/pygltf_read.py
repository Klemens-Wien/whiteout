"""Tiny GLB reader for the asset tools."""
import json, struct
import numpy as np
T = {5126: 'f4', 5123: 'u2', 5125: 'u4', 5121: 'u1', 5120: 'i1', 5122: 'i2'}; K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + n]); o = 28 + n
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = K[a['type']]; t = np.dtype('<' + T[a['componentType']]); st = v.get('byteStride', c * t.itemsize)
        raw = np.frombuffer(b, 'u1', v['byteLength'], o + v['byteOffset']).reshape(-1, st)[:a['count'], :c * t.itemsize]; q = np.frombuffer(raw.tobytes(), t).reshape(a['count'], c)
        return q / (127 if t.itemsize == 1 and t.kind == 'i' else 255) if a.get('normalized') else q
    return {m['name'].removeprefix('m_'): {**{k: acc(i) for k, i in m['primitives'][0]['attributes'].items()}, 'indices': acc(m['primitives'][0]['indices']).reshape(-1, 3).astype(int), **({'TARGETS': [acc(t['POSITION']) for t in m['primitives'][0]['targets']]} if 'targets' in m['primitives'][0] else {})} for m in j['meshes']}
