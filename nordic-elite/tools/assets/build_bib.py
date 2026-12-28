"""Folds of the start number vest. Usage: build_bib.py <public/assets>   Output: textures/bib_folds.webp (RG slope, B shade); u runs around the chest, v up."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
W, H = 1024, 256; rng = np.random.default_rng(9); u, v = np.meshgrid((np.arange(W) + .5) / W, 1 - (np.arange(H) + .5) / H); X, Y = (u - .5) * 1.0, v * .46
wrap = lambda s: (lambda n: n / n.std())(gaussian_filter(rng.normal(size=(H, W)), s, mode=('nearest', 'wrap')))
def pull(cx, cy, dx, dy, n, amp, reach):
    """Tension folds that fan out from a point where the vest is held."""
    d = X - cx; d = (d + .5) % 1 - .5; a = np.arctan2(d * dx + (Y - cy) * dy, np.abs(d * dy - (Y - cy) * dx) + 1e-3); r = np.hypot(d, Y - cy); return amp * np.sin(a * n + wrap((14, 20)) * .9) * np.exp(-(r / reach) ** 2) * np.clip(r / .03, 0, 1)
h = sum(pull(s * .25 + (0 if k == 0 else 0), .30, -s, -.8, 13, .0024, .15) for k in (0,) for s in (-1, 1)); h += sum(pull(s * .13, .44, s * .2, -1, 15, .0017, .16) for s in (-1, 1)) + sum(pull(.5 + s * .13, .44, s * .2, -1, 14, .0017, .16) for s in (-1, 1)); warp = wrap((26, 30)) * 12
h += .0016 * np.sin(X * 2 * np.pi * 17 + wrap((40, 14)) * 1.5) * np.exp(-(Y - .085) / .07) * (Y > .075) + .0011 * map_coordinates(wrap((5, 24)), [np.arange(H)[:, None] + warp, np.arange(W)[None] + 0 * warp], order=1, mode='wrap') + .0007 * wrap((12, 9))
h = gaussian_filter(h, 1.2, mode=('nearest', 'wrap')); gy, gx = np.gradient(h); nx, ny = -gx / (1.0 / W), gy / (.46 / H); shade = np.clip(.78 + (h - gaussian_filter(h, 16, mode=('nearest', 'wrap'))) / .0075, 0, 1)
Image.fromarray((np.clip(np.stack([nx * .5 + .5, ny * .5 + .5, shade], -1), 0, 1) * 255).round().astype('uint8')).save(sys.argv[1] + '/textures/bib_folds.webp', quality=88, method=6); print('tilt', np.hypot(nx, ny).mean())
