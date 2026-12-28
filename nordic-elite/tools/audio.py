"""Synthesises every sound of the game from scratch (numpy only, no samples). Usage: python3 tools/audio.py [amb|crowd|sfx|menu|ceremony]
Loops are built on circular buffers, so they repeat without a seam. Files get a wrapped margin because MP3 adds padding."""
import json, os, subprocess, sys
import numpy as np
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio')
rng = np.random.default_rng(7)
T = lambda s: int(round(s * SR))
def t_(n): return np.arange(n) / SR
def gauss_band(f, lo, hi, w=0.5):
    """Smooth band pass on a log axis, w = edge width in octaves."""
    lf = np.log2(np.maximum(f, 1.0)); return 1 / (1 + np.exp(-(lf - np.log2(lo)) / w * 4)) / (1 + np.exp((lf - np.log2(hi)) / w * 4))
def noise(n, lo, hi, tilt=0.0, w=0.5):
    """Periodic coloured noise, tilt in dB per octave."""
    f = np.fft.rfftfreq(n, 1 / SR); a = gauss_band(f, lo, hi, w) * (np.maximum(f, 20) / 1000) ** (tilt / 6.02)
    x = np.fft.irfft(a * np.exp(2j * np.pi * rng.random(len(f))) * np.sqrt(-np.log(rng.random(len(f)) + 1e-12)), n); return x / np.sqrt(np.mean(x ** 2))
def shape(x, fn): f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) * fn(f), len(x))
def band(x, lo, hi, w=0.5): return shape(x, lambda f: gauss_band(f, lo, hi, w))
def lfo(n, cycles, depth, ph=None): return 1 + depth * np.sin(2 * np.pi * (cycles * np.arange(n) / n + (rng.random() if ph is None else ph)))
def ir(sec, bright=6000, pre=0.012):
    n = T(sec); t = t_(n); x = rng.standard_normal(n); f = np.fft.rfftfreq(n, 1 / SR); hi = shape(x, lambda f: gauss_band(f, 1200, bright)) * np.exp(-t * 9 / sec); lo = shape(x, lambda f: gauss_band(f, 120, 1200)) * np.exp(-t * 5.5 / sec)
    y = np.concatenate([np.zeros(T(pre)), hi + lo]); return y / np.sqrt(np.sum(y ** 2))
def conv(x, h, circular=False):
    if circular: n = len(x); k = np.zeros(n); m = min(n, len(h)); k[:m] = h[:m]; return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(k), n)
    n = len(x) + len(h) - 1; N = 1 << int(np.ceil(np.log2(n))); return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(h, N), N)[:n]
def env(n, a, d, hold=0.0): t = t_(n); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a - hold) / d)
def fade(x, a=0.002, b=0.01):
    x = x.copy(); na, nb = T(a), T(b); r = np.linspace(0, 1, na); q = np.linspace(1, 0, nb)
    if x.ndim == 2: r, q = r[:, None], q[:, None]
    x[:na] *= r; x[-nb:] *= q; return x
def norm(x, peak=0.9, rms=None):
    if rms: x = x * rms / np.sqrt(np.mean(x ** 2)); x = np.tanh(x * 1.0) if np.max(np.abs(x)) > 0.95 else x; return x
    return x * peak / np.max(np.abs(x))
def add(buf, i, x, circular=True):
    n = len(buf); i = int(i)
    if circular: k = (i + np.arange(len(x))) % n; np.add.at(buf, k, x) if len(x) > n else buf.__setitem__(k, buf[k] + x)
    else: m = min(len(x), n - i); buf[i:i + m] += x[:m]
def write(name, x, br, rate=SR, loop=False, fmt='mp3'):
    if loop: m = T(LOOP_PAD); x = np.concatenate([x[-m:], x, x[:m]])
    ch = 2 if x.ndim == 2 else 1; raw = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    codec = ['-c:a', 'libmp3lame', '-b:a', f'{br}k'] if fmt == 'mp3' else ['-c:a', 'pcm_s16le']
    p = os.path.join(OUT, f'{name}.{fmt}'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-ar', str(rate), *codec, '-map_metadata', '-1', p], input=raw, check=True); print(name, round(len(x) / SR, 2), 's', os.path.getsize(p) // 1024, 'KB', 'rms', round(float(np.sqrt(np.mean(x ** 2))), 3), 'peak', round(float(np.max(np.abs(x))), 2))
LOOP_PAD = 0.2

# ---- wind, in-run and snow ----------------------------------------------------------------------------------------
def amb():
    n = T(11); low = noise(n, 60, 420, -5) * lfo(n, 3, 0.35) * lfo(n, 7, 0.2); mid = noise(n, 250, 900, -4) * lfo(n, 5, 0.45) * lfo(n, 11, 0.15)
    whistle = np.zeros(n)
    for c, k in ((620, 2), (910, 3)): whistle += band(noise(n, c * 0.93, c * 1.07, 0, 0.12), c * 0.9, c * 1.1, 0.12) * np.maximum(0, lfo(n, k, 1.0) - 0.7) * 0.25
    write('wind', norm(low + 0.55 * mid + whistle, rms=0.17), 56, 32000, True)
    n = T(9); air = noise(n, 350, 5200, -3.2) * lfo(n, 4, 0.18) * lfo(n, 13, 0.1) + 0.8 * noise(n, 90, 500, -4) * lfo(n, 9, 0.3); write('air', norm(air, rms=0.17), 64, 32000, True)
    # in-run: skis in the ceramic track, a hollow hiss with a light flutter over the studs
    n = T(5); t = t_(n); flutter = 0.55 + 0.45 * np.maximum(0, np.sin(2 * np.pi * 26 * t)) ** 2; a = noise(n, 500, 5200, -2) * flutter; b = sum(band(noise(n, c * 0.9, c * 1.1, 0, 0.2), c * 0.85, c * 1.15, 0.2) * g for c, g in ((210, 0.7), (430, 0.5), (980, 0.3))); write('inrun', norm(a + b * lfo(n, 5, 0.25), rms=0.16), 64, 32000, True)
    # gliding on snow: soft hiss with fine crystals
    n = T(7); hiss = noise(n, 1400, 9000, -4) * lfo(n, 5, 0.12); grain = np.zeros(n)
    for _ in range(2600): m = int(rng.integers(50, 260)); add(grain, rng.integers(n), rng.standard_normal(m) * np.exp(-np.arange(m) / (m / 4)) * rng.random() ** 2)
    write('glide', norm(hiss + 0.5 * band(grain, 900, 6500) / np.sqrt(np.mean(grain ** 2)) * 0.7 + 0.35 * noise(n, 150, 600, -3), rms=0.15), 64, 32000, True)

# ---- voices ---------------------------------------------------------------------------------------------------------
VOWEL = {'a': ((760, 1), (1250, .6), (2600, .28)), 'e': ((520, 1), (1850, .5), (2550, .3)), 'o': ((450, 1), (820, .7), (2500, .12)), 'u': ((330, 1), (700, .4), (2300, .08)), 'i': ((300, 1), (2200, .4), (2950, .3)), 'E': ((640, 1), (1650, .55), (2500, .3))}
def formant(x, v, shift=1.0): return shape(x, lambda f: sum(g / (1 + ((f - c * shift) / (c * 0.09 + 45)) ** 2) for c, g in VOWEL[v]) + 0.015 * gauss_band(f, 200, 6000))
def glottal(f0, vib=0.012, rough=0.02):
    n = len(f0); t = t_(n); f = f0 * (1 + vib * np.sin(2 * np.pi * (5 + rng.random()) * t + rng.random() * 6)) * (1 + rough * np.interp(np.arange(n), np.arange(0, n + 900, 900), rng.standard_normal(n // 900 + 2)[: len(np.arange(0, n + 900, 900))])); p = np.cumsum(f) / SR + rng.random(); s = p % 1; return np.where(s < 0.62, np.sin(np.pi * s / 0.62) ** 2 * 2 - 0.62, -0.62) - 0.0
def bus(n): return {v: np.zeros(n) for v in VOWEL}
def mixdown(b, h, dry=0.35, circular=True, shift=1.0): x = sum(formant(b[v], v, shift) for v in b); w = conv(x, h, circular); m = min(len(x), len(w)); return dry * x[:m] / np.sqrt(np.mean(x ** 2)) + w[:m] / np.sqrt(np.mean(w ** 2))
def bell(f, sec=0.5):
    n = T(sec); t = t_(n); r = ((1, 1, .22), (1.51, .7, .16), (2.13, .6, .12), (2.9, .5, .08), (4.2, .35, .05), (5.5, .2, .035)); x = sum(g * np.sin(2 * np.pi * f * k * (1 + rng.normal(0, .004)) * t + rng.random() * 6) * np.exp(-t / d) for k, g, d in r); return x + 0.4 * rng.standard_normal(n) * np.exp(-t / 0.003)
def cheers(n, count, lo, hi, dmin, dmax, when=None):
    b = bus(n)
    for _ in range(count):
        d = rng.uniform(dmin, dmax); m = T(d); f = rng.uniform(lo, hi); u = np.linspace(0, 1, m); f0 = f * (0.82 + 0.3 * np.sin(np.pi * u ** 0.7) - 0.14 * u); g = np.sin(np.pi * u ** 0.6) ** 0.7 * rng.uniform(0.3, 1) ** 2; v = rng.choice(list('aaaeoEo')); i = rng.integers(n) if when is None else T(when()); x = glottal(f0, 0.015, 0.03) * g + 0.12 * rng.standard_normal(m) * g; add(b[v], i, x, when is None)
    return b
def crowd():
    n = T(13); b = bus(n)
    for _ in range(2600): m = T(rng.uniform(0.09, 0.26)); u = np.linspace(0, 1, m); f = rng.choice([rng.uniform(95, 160), rng.uniform(170, 260)]); add(b[rng.choice(list(VOWEL))], rng.integers(n), glottal(f * (1 + 0.12 * np.sin(np.pi * u) * rng.choice([-1, 1])), 0, 0.02) * np.sin(np.pi * u) ** 0.8 * rng.uniform(0.2, 1) ** 2)
    x = mixdown(b, ir(1.3, 4000), 0.25) + 0.25 * noise(n, 250, 2500, -4); write('crowd', norm(band(x, 160, 4200), rms=0.15), 64, 32000, True)
    # cheering with cowbells
    n = T(11); x = mixdown(cheers(n, 230, 210, 520, 0.5, 1.7), ir(1.5, 5200), 0.3); bells = np.zeros(n)
    for f, rate in ((590, 3.6), (700, 3.1), (845, 4.2), (1010, 3.4)):
        k = int(rate * 11)
        for i in range(k): add(bells, T(((i + rng.normal(0, .05)) % k) * 11 / k), bell(f * rng.uniform(.995, 1.005)) * rng.uniform(.3, 1))
    bells = bells + 1.2 * conv(bells, ir(0.9, 7000), True); clap = np.zeros(n)
    for _ in range(1500): m = T(rng.uniform(.008, .02)); add(clap, rng.integers(n), rng.standard_normal(m) * np.exp(-np.arange(m) / (m / 4)) * rng.random())
    clap = band(clap, 700, 3800); x = x + 0.42 * bells / np.sqrt(np.mean(bells ** 2)) + 0.4 * clap / np.sqrt(np.mean(clap ** 2)); write('cheer', norm(band(x, 180, 9000), rms=0.16), 80, 32000, True)
    # chant beside the course: hei-a, hei-a, hei-a
    beat = 0.46; n = T(beat * 16); b = bus(n)
    for _ in range(11):
        f = rng.choice([rng.uniform(130, 190), rng.uniform(230, 320)]); lag = rng.normal(0.03, .03); g = rng.uniform(.4, 1)
        for i in range(0, 16, 2):
            for j, (v, d, k) in enumerate((('E', .3, 1.12), ('a', .4, .95))): m = T(d); u = np.linspace(0, 1, m); add(b[v], T((i + j) * beat + lag + rng.normal(0, .015)) % n, glottal(f * k * (1.03 - .07 * u), .01, .03) * np.minimum(1, u * 9) * np.exp(-u * 2.2) * g)
    x = mixdown(b, ir(0.7, 4500), 0.7); bells = np.zeros(n)
    for i in range(32): add(bells, T(i * beat / 2 + rng.normal(0, .012)) % n, bell(760) * (1 if i % 2 == 0 else .5) * rng.uniform(.6, 1))
    write('heia', norm(x + .35 * bells / np.sqrt(np.mean(bells ** 2)), rms=0.15), 64, 32000, True)
    # single reactions
    n = T(4.6)
    for name, cnt, lo, hi in (('roar', 190, 220, 560), ('hurra', 120, 200, 480)):
        b = cheers(n, cnt, lo, hi, .5, 1.5, lambda: min(2.6, abs(rng.normal(0, .55)) + (rng.random() < .3) * rng.random() * 2)); x = mixdown(b, ir(1.4, 5200), .35, False); m = len(x); t = t_(m); w = rng.standard_normal(m) * 0
        cl = np.zeros(m)
        for _ in range(900): q = T(rng.uniform(.008, .02)); add(cl, T(min(4.2, .3 + rng.random() * 3.6)), rng.standard_normal(q) * np.exp(-np.arange(q) / (q / 4)) * rng.random(), False)
        cl = band(cl, 700, 3800); x = (x + .35 * cl / np.sqrt(np.mean(cl ** 2))) * np.minimum(1, t / .12) * np.exp(-np.maximum(0, t - 1.6) / 1.1); write(name, fade(norm(band(x, 180, 8000), .9), .01, .3), 72, 32000)
    n = T(2.6); b = bus(n)
    for _ in range(60): m = T(rng.uniform(1, 1.7)); u = np.linspace(0, 1, m); f = rng.choice([rng.uniform(140, 210), rng.uniform(240, 340)]); add(b['o' if rng.random() < .7 else 'u'], T(abs(rng.normal(0, .1))), glottal(f * (1.12 - .34 * u), .01, .02) * np.sin(np.pi * u ** .5) * rng.uniform(.3, 1), False)
    write('ooh', fade(norm(mixdown(b, ir(1.1, 3500), .35, False), .8), .01, .3), 56, 32000)

# ---- single sounds, one wave file with offsets ------------------------------------------------------------------------
def crunch(sec, dens, lo, hi, a, d):
    n = T(sec); x = np.zeros(n)
    for _ in range(int(dens * sec)): m = int(rng.integers(40, 300)); add(x, rng.integers(max(1, n - m)), rng.standard_normal(m) * np.exp(-np.arange(m) / (m / 4)) * rng.random() ** 2, False)
    return band(x, lo, hi) * env(n, a, d)
def thud(f0, f1, sec, d): n = T(sec); t = t_(n); f = f1 + (f0 - f1) * np.exp(-t * 26); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .003, d)
def pad(x, n): return np.concatenate([x, np.zeros(max(0, n - len(x)))])[:n]
def hit(parts):
    n = max(len(p) for p in parts); return sum(pad(p, n) for p in parts)
def at(x, s): return np.concatenate([np.zeros(T(s)), x])
def nburst(sec, lo, hi, a, d, tilt=0): n = T(sec); return noise(n, lo, hi, tilt) * env(n, a, d)
def tone(f, sec, a, d, h=((1, 1), (2, .25), (3, .08))): n = T(sec); t = t_(n); return sum(g * np.sin(2 * np.pi * f * k * t) for k, g in h) * env(n, a, d)
def sfx():
    S = {}
    S['click'] = (hit([nburst(.05, 1200, 4200, .001, .006) * .3, tone(420, .06, .001, .014) * .5]), .35); S['back'] = (hit([nburst(.05, 700, 2600, .001, .007) * .3, tone(300, .06, .001, .016) * .5]), .35)
    S['green'] = (fade(tone(988, .26, .006, .5, ((1, 1), (2, .3), (3, .12))), .004, .05), .5); S['beep'] = (fade(tone(740, .16, .005, .5), .004, .04), .5); S['go'] = (fade(tone(1110, .5, .005, .6), .004, .1), .6)
    S['start'] = (hit([thud(120, 62, .4, .1) * .7, nburst(.6, 350, 3000, .05, .16, -3) * .35, at(crunch(.4, 500, 700, 5000, .02, .12), .06) * .8, tone(233, .12, .001, .03) * .3]), .75)
    n = T(.8); t = t_(n); sweep = sum(band(noise(n, c * .7, c * 1.4), c * .6, c * 1.6) * np.exp(-((t - .06 - i * .07) / .085) ** 2) for i, c in enumerate((380, 620, 950, 1500, 2300))); S['takeoff'] = (hit([thud(105, 48, .5, .11) * .9, sweep * .34, nburst(.12, 900, 5000, .001, .02) * .3]), .85)
    clat = lambda f, g: tone(f, .16, .001, .022, ((1, 1), (2.7, .5), (4.9, .3))) * g
    S['land'] = (hit([thud(92, 40, .5, .13), nburst(.5, 400, 7000, .002, .075, -2) * .5, at(clat(610, .4), .012), at(clat(760, .3), .034), at(crunch(.5, 900, 600, 6000, .01, .14), .02) * 1.1]), .95); S['soft'] = (hit([thud(80, 42, .45, .1) * .8, nburst(.5, 500, 6000, .006, .1, -3) * .34, at(crunch(.5, 700, 600, 5000, .02, .16), .02)]), .8)
    S['crash'] = (hit([thud(100, 38, .6, .16), nburst(1.7, 250, 6000, .004, .4, -3) * .45, *(at(hit([thud(90, 45, .4, .1) * g, clat(rng.uniform(500, 900), .4 * g), crunch(.4, 900, 400, 5000, .004, .12) * g]), q) for q, g in ((.24, .8), (.5, .65), (.83, .5), (1.15, .3)))]), .95)
    for i in range(3): S[f'pole{i}'] = (hit([nburst(.07, 1500, 6500, .001, .009) * .4, tone(430 + 45 * i, .07, .001, .012, ((1, 1), (2.4, .5))) * .32, at(crunch(.16, 900, 1200, 7000, .004, .045), .006) * 1.1]), .55)
    for i in range(3): n = T(.44); u = np.linspace(0, 1, n); S[f'stroke{i}'] = (noise(n, 900 + 120 * i, 6200, -3) * np.sin(np.pi * u ** .8) ** 1.6 * .5 + pad(crunch(.44, 700, 900, 5500, .1, .2), n) * .6, .5)
    for i, (d, lo) in enumerate(((.5, 500), (.42, 900))): n = T(d); u = np.linspace(0, 1, n); S[f'breath{i}'] = (formant(noise(n, 300, 7000, -2), 'a' if i == 0 else 'e') * np.sin(np.pi * u ** (.55 if i == 0 else 1.1)) ** 1.4, .4)
    S['tick'] = (tone(1480, .12, .002, .03, ((1, 1), (2, .2))), .3); S['score'] = (hit([tone(659.3, .9, .004, .28), at(tone(987.8, .9, .004, .32), .13)]), .5); S['split'] = (hit([tone(880, .3, .003, .09), at(tone(1318.5, .4, .003, .12), .09)]), .4); S['skid'] = (nburst(.5, 700, 6500, .06, .16, -1), .5)
    g = hit([nburst(.5, 200, 9000, .0005, .03, -2) * 1.2, thud(170, 60, .3, .05)]); S['gun'] = (fade(conv(g, ir(1.1, 5000)) * .5 + pad(g, len(g) + T(1.1) + T(.012) - 1), .0005, .3), .95)
    gap = T(.06); parts, table, i = [np.zeros(gap)], {}, gap
    for k, (x, p) in S.items(): x = fade(norm(x, p), .0005, .012); table[k] = [round(i / SR * 1000), round(len(x) / SR * 1000)]; parts += [x, np.zeros(gap)]; i += len(x) + gap
    write('sfx', np.concatenate(parts), 0, 32000, False, 'wav'); json.dump(table, open(os.path.join(OUT, '..', '..', 'src', 'audio', 'sprites.json'), 'w'))

# ---- music ------------------------------------------------------------------------------------------------------------
N = {k: i for i, k in enumerate(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'])}
def hz(s): return 440 * 2 ** ((N[s[:-1]] + 12 * (int(s[-1]) + 1) - 69) / 12)
def strings(f, sec, bright, a=.5, r=.7, vib=.004):
    n = T(sec + r); t = t_(n); e = np.minimum(1, t / a) ** 1.3 * np.where(t > sec, np.exp(-(t - sec) / (r / 4)), 1); out = np.zeros((n, 2))
    for i, (det, pan) in enumerate(((-.0052, .1), (-.0021, .75), (.0008, .4), (.0027, .2), (.0058, .9))):
        ph = 2 * np.pi * f * (1 + det) * t + vib * f / 5.2 * np.sin(2 * np.pi * (4.9 + .13 * i) * t + i) * np.minimum(1, t / 1.2); x = np.zeros(n); K = int(min(30, 9000 / f)); p0 = rng.random(K + 1) * 6.28
        for k in range(1, K + 1): x += np.sin(k * ph + p0[k]) / k / (1 + (k * f / bright) ** 2)
        out[:, 0] += x * np.cos(pan * np.pi / 2); out[:, 1] += x * np.sin(pan * np.pi / 2)
    return out * e[:, None] * .3
def piano(f, sec, vel=1.0):
    n = T(sec); t = t_(n); x = np.zeros(n)
    for k in range(1, 13):
        fk = k * f * np.sqrt(1 + 4e-4 * k * k)
        if fk < 9000: x += np.sin(2 * np.pi * fk * t + k) * np.exp(-t * (1.1 + .32 * k + f / 900)) * vel ** (k * .16) / k ** 1.25
    x += .05 * nburst(sec, 300, 2500, .001, .012)[:n]; p = np.clip((np.log2(f / 130) / 4), 0, 1); return fade(np.stack([x * np.cos((.3 + .35 * p) * np.pi / 2), x * np.sin((.3 + .35 * p) * np.pi / 2)], 1) * vel, .002, .05)
def horn(f, sec, vel=1.0, a=.09):
    n = T(sec + .25); t = t_(n); e = np.minimum(1, t / a) * np.where(t > sec, np.exp(-(t - sec) / .06), 1); e *= .82 + .18 * np.exp(-t / .3); br = 500 + 1700 * vel * e; ph = 2 * np.pi * f * t + .0035 * f / 5 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, np.maximum(0, t - .3)); x = np.zeros(n)
    for k in range(1, 15):
        if k * f < 8000: x += np.sin(k * ph + .3 * k) / k ** .55 * np.exp(-(k * f / br) * .9)
    return np.stack([x * .62, x * .78], 1) * e[:, None] * vel
def drum(f=62, sec=1.0, g=1.0, body=.32): x = hit([thud(f * 2.1, f, sec, body), nburst(sec, 90, 900, .001, .05, -4) * .3]) * g; return np.stack([x, x], 1)
def shaker(g=1.0, w=.028): x = nburst(.12, 3500, 11000, .004, w) * g * .2; return np.stack([x * .5, x * .85], 1)
def snare(g=1.0): x = hit([nburst(.3, 900, 8000, .001, .07) * .45, thud(260, 180, .2, .05) * .6]) * g; return np.stack([x * .8, x * .7], 1)
class Song:
    def __init__(s, bpm, bars, tail=0.0): s.b = 60 / bpm; s.n = T(bars * 4 * s.b + tail); s.dry = np.zeros((s.n, 2)); s.wet = np.zeros((s.n, 2)); s.circ = tail == 0
    def put(s, bar, beat, x, g=1.0, wet=.3):
        i = T((bar * 4 + beat) * s.b); k = i + np.arange(len(x))
        if s.circ: k %= s.n
        else: k = k[k < s.n]; x = x[: len(k)]
        s.dry[k] += x * g; s.wet[k] += x * g * wet
    def mix(s, sec=2.4):
        h = [ir(sec, 5000), ir(sec, 5000)]; w = np.stack([conv(s.wet[:, c], h[c], s.circ)[: s.n] for c in (0, 1)], 1); x = s.dry + w * 1.5; x = np.stack([shape(x[:, c], lambda f: 1 / (1 + (28 / np.maximum(f, 1)) ** 4)) for c in (0, 1)], 1); r = np.sqrt(np.mean(x ** 2)); return np.tanh(x * (.17 / r) * 1.05)
def menu():
    """Menu theme: D minor, 92 bpm, 28 bars. Quiet piano figure, then strings, pulse and a horn call."""
    s = Song(92, 28); C = [('D', 'F', 'A'), ('Bb', 'D', 'F'), ('F', 'A', 'C'), ('C', 'E', 'G')]; B = [('D', 'F', 'A'), ('Bb', 'D', 'F'), ('G', 'Bb', 'D'), ('A', 'C#', 'E')]
    def chord(bar): return (B if (bar // 4) % 2 else C)[bar % 4]
    for bar in range(28):
        c = chord(bar); r = c[0]; full = bar >= 8; peak = 16 <= bar < 24; low = r + ('2' if N[r] >= 5 else '3') if N[r] < 9 else r + '2'
        arp = [c[0] + '4', c[2] + '4', c[1] + '5', c[2] + '4', c[0] + '5', c[2] + '4', c[1] + '5', c[2] + '4']
        for i, k in enumerate(arp): s.put(bar, i * .5 + (.012 if i % 2 else 0), piano(hz(k), 2.2, (.62 if i % 4 == 0 else .42) + (.08 if peak else 0)), .34 if not peak else .26, .5)
        s.put(bar, 0, piano(hz(low), 3.4, .7), .42, .35)
        g = .15 if not full else .24 if not peak else .3
        for k, q in ((c[0] + '3', 1), (c[2] + '3', .85), (c[1] + '4', .7)): s.put(bar, 0, strings(hz(k), 4 * s.b, 900 if not full else 1500, .55), g * q, .5)
        if full:
            for i in range(8): s.put(bar, i * .5, strings(hz(low), .16, 700, .01, .12) , .42 if i % 4 == 0 else .27, .1)
            for i in range(16): s.put(bar, i * .25, shaker(1 if i % 4 == 2 else .5), .5 if not peak else .7, .15)
            for q, v in ((0, 1), (2.5, .55), (3, .7)) if not peak else ((0, 1), (1.5, .5), (2, .8), (2.75, .5), (3, .7), (3.5, .6)): s.put(bar, q, drum(55, .9, v), .5, .3)
        if peak and bar % 2 == 1: s.put(bar, 1, snare(.5), .4, .5); s.put(bar, 3, snare(.7), .4, .5)
    M = [(8, 0, 'A4', 3), (8, 3, 'D5', 1), (9, 0, 'F5', 2.5), (9, 2.5, 'E5', .5), (9, 3, 'D5', 1), (10, 0, 'C5', 3), (10, 3, 'A4', 1), (11, 0, 'G4', 4), (12, 0, 'A4', 3), (12, 3, 'D5', 1), (13, 0, 'F5', 2), (13, 2, 'G5', 1), (13, 3, 'F5', 1), (14, 0, 'D5', 2), (14, 2, 'Bb4', 2), (15, 0, 'C#5', 2), (15, 2, 'E5', 2)]
    for off, v in ((0, .62), (8, .95)):
        for b, q, k, d in M:
            s.put(b + off, q, horn(hz(k) / 2, d * s.b * .95, v), .26 if off == 0 else .3, .6)
            if off: s.put(b + off, q, strings(hz(k), d * s.b * .96, 2600, .12, .3, .006), .26, .6)
    write('menu', s.mix(2.8), 112, SR, True)
def ceremony():
    """Medal ceremony: D major, 84 bpm, brass over timpani, ends on a held chord."""
    s = Song(84, 10, 5.0); C = [('D', 'F#', 'A'), ('G', 'B', 'D'), ('A', 'C#', 'E'), ('D', 'F#', 'A'), ('B', 'D', 'F#'), ('G', 'B', 'D'), ('E', 'G', 'B'), ('A', 'C#', 'E'), ('G', 'B', 'D'), ('D', 'F#', 'A')]
    for bar, c in enumerate(C):
        last = bar == 9; d = (4 if not last else 6) * s.b; low = c[0] + ('2' if N[c[0]] >= 4 else '3')
        for k, q in ((low, 1), (c[0] + '4' if N[c[0]] < 5 else c[0] + '3', .8), (c[1] + '4', .7), (c[2] + '4', .7)): s.put(bar, 0, strings(hz(k), d, 1700, .35), .24 * q, .5); s.put(bar, 0, horn(hz(k) / (1 if k == low else 1), d * .94, .55 if not last else .75, .16), .1 * q, .5)
        for q, v in ((0, 1), (3, .45), (3.5, .6)) if not last else ((0, 1),): s.put(bar, q, drum(hz(low) if hz(low) < 90 else hz(low) / 2, 1.5, v, .5), .55, .5)
        if bar % 2 == 0 or last: n = T(2.2); cy = noise(n, 2500, 12000, 1) * env(n, .004 if not last else .01, .55) * .1; s.put(bar, 0, np.stack([cy, np.roll(cy, 300)], 1), .7, .5)
    M = [(0, 0, 'A4', 1.5), (0, 1.5, 'A4', .5), (0, 2, 'D5', 2), (1, 0, 'B4', 1), (1, 1, 'D5', 1), (1, 2, 'G5', 2), (2, 0, 'F#5', 1.5), (2, 1.5, 'E5', .5), (2, 2, 'C#5', 2), (3, 0, 'D5', 3), (3, 3, 'A4', 1), (4, 0, 'F#5', 1.5), (4, 1.5, 'E5', .5), (4, 2, 'D5', 2), (5, 0, 'B4', 1), (5, 1, 'D5', 1), (5, 2, 'G5', 2), (6, 0, 'G5', 1.5), (6, 1.5, 'F#5', .5), (6, 2, 'E5', 2), (7, 0, 'A5', 2), (7, 2, 'G5', 1), (7, 3, 'E5', 1), (8, 0, 'B5', 2), (8, 2, 'A5', 1), (8, 3, 'G5', 1), (9, 0, 'F#5', 6)]
    for b, q, k, d in M: s.put(b, q, horn(hz(k), d * s.b * .93, .95, .05), .2, .5); s.put(b, q, horn(hz(k) / 2, d * s.b * .93, .8, .06), .16, .5)
    write('ceremony', fade(s.mix(2.6), .01, 2.5), 112)
os.makedirs(OUT, exist_ok=True)
for k in sys.argv[1:] or ['amb', 'crowd', 'sfx', 'menu', 'ceremony']: rng = np.random.default_rng(7); globals()[k]()
