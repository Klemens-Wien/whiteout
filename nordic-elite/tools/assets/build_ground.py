"""Snow surface (wind-packed, granular) and trampled snow with boot prints. Usage: build_ground.py <public/assets dir>"""
import sys, math
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = sys.argv[1]

def spec(n, beta, lo, hi, seed, aniso=(1, 1)):
    """Tileable power-law noise with unit variance."""
    r = np.random.default_rng(seed); fx = np.fft.fftfreq(n)[None] * n * aniso[0]; fy = np.fft.fftfreq(n)[:, None] * n * aniso[1]
    f = np.hypot(fx, fy); f[0, 0] = 1
    a = f ** (-beta / 2) * ((f >= lo) & (f <= hi)); a[0, 0] = 0
    v = np.real(np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * a))
    return (v - v.mean()) / v.std()

def warp(h, dx, dy):
    n = h.shape[0]; y, x = np.mgrid[0:n, 0:n].astype(float)
    return map_coordinates(h, [y + dy, x + dx], order=1, mode='wrap')

def normals(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    l = np.sqrt(gx ** 2 + gy ** 2 + 1); return -gx / l * .5 + .5, gy / l * .5 + .5

def save(name, r, g, b, q):
    im = np.stack([r, g, b], -1); Image.fromarray((np.clip(im, 0, 1) * 255).round().astype('uint8')).save(f'{OUT}/textures/{name}.webp', quality=q, method=6)

def snow(n=1024):
    drift = spec(n, 3.4, 2, 24, 1)
    crust = np.maximum(0, warp(spec(n, 3.0, 3, 40, 3, (1, 3.4)), 14 * spec(n, 3, 2, 8, 9), 9 * spec(n, 3, 2, 8, 10)))     # wind ripples with a sharp lee side
    crust = np.minimum(crust, 1.4) ** 1.3
    clump = np.maximum(0, spec(n, 2.2, 30, 130, 4) - .5)
    grain = spec(n, 1.0, 150, 480, 5)
    h = .75 * drift + .55 * crust + .14 * clump + .035 * grain
    r, g = normals(h, 1.15); save('snow_detail', r, g, np.clip(.75 * drift * .2 + .1 * crust + .5, 0, 1), 86)

def prints(n=1024, count=210):
    """Boot prints on 4 m x 4 m: r, g = slope, b = depth."""
    rng = np.random.default_rng(7); h = np.zeros((n, n)); y, x = np.mgrid[0:n, 0:n].astype(float); px = n / 4.0
    for _ in range(count):
        cx, cy, a = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(0, math.tau); step = rng.choice([-1, 1])
        dx = (x - cx + n / 2) % n - n / 2; dy = (y - cy + n / 2) % n - n / 2
        near = (np.abs(dx) < .3 * px) & (np.abs(dy) < .3 * px); u = (dx[near] * math.cos(a) + dy[near] * math.sin(a)) / px; v = (-dx[near] * math.sin(a) + dy[near] * math.cos(a)) / px
        half = np.where(u > 0, .052, .043) * np.sqrt(np.clip(1 - (u / .155) ** 4, 0, 1)); d = half - np.abs(v - step * .008 * np.sin(u * 14))
        sole = np.clip(d / .012, 0, 1) * (1 + .18 * np.sign(np.sin(u * 230)) * (d > .006)); rim = np.exp(-((d + .014) / .013) ** 2) * (np.abs(u) < .19)
        deep = rng.uniform(.5, 1); h[near] = np.where(sole > .05, np.minimum(h[near], 0) * .35 - sole * deep, h[near] + rim * .28 * deep)
    h = gaussian_filter(h, 1.3, mode='wrap') + .16 * spec(n, 2.4, 6, 220, 21)
    r, g = normals(h, 3.2); save('snow_prints', r, g, np.clip(.62 + h * .38, 0, 1), 84)

snow(); prints()
