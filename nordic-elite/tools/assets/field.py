"""Vector fields on a mesh, shared by build_athletes.py and build_cloth.py."""
import numpy as np

def smooth(p, idx, f, it, lam=.6):
    """Averages the field f over neighbouring corners. Corners at the same place count as one."""
    _, w = np.unique(np.round(p * 5000).astype(int), axis=0, return_inverse=True); w = w.reshape(-1); m = w.max() + 1; count = np.bincount(w, minlength=m)[:, None]
    q = np.zeros((m, f.shape[1])); np.add.at(q, w, f); q /= count
    e = np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]); e = np.unique(np.sort(w[e], 1), axis=0); e = e[e[:, 0] != e[:, 1]]; deg = np.maximum(np.bincount(e.ravel(), minlength=m)[:, None], 1)
    for _ in range(it):
        s = np.zeros_like(q); np.add.at(s, e[:, 0], q[e[:, 1]]); np.add.at(s, e[:, 1], q[e[:, 0]]); q += lam * (s / deg - q)
    return q[w]

def slide(p, idx, n, f, it):
    """Keeps the shape that f makes and evens out how the cloth slides along the body, so that printed lines stay straight."""
    across = lambda a: a - n * np.einsum('ij,ij->i', a, n)[:, None]
    return f + across(smooth(p, idx, f, it) - f)

def cuffs(p, J):
    """1 where the suit may hang loose, 0 at the edges that end in boots and gloves. J holds the joints of the rig."""
    reach = lambda j, a, b: np.clip((np.linalg.norm(p - np.array(J[j]), axis=1) - a) / b, 0, 1)
    hand = np.minimum(reach('handL', .05, .09), reach('handR', .05, .09)); leg = np.clip((p[:, 1] - J['footL'][1] - .17) / .13, 0, 1)
    return (hand * leg * leg * (3 - 2 * leg))[:, None]
