"""Texture layout of the head: the body layout gives the face a fifth of the width, this one gives it half. Inner parts of eyes and mouth move into the corners."""
import numpy as np

def _axis(lo, hi, mid, wide, gain):
    t = np.linspace(lo, hi, 2001); d = 1 + gain * np.exp(-((t - mid) / wide) ** 2); c = np.r_[0, np.cumsum((d[1:] + d[:-1]) / 2)]; return t, c / c[-1]
AU, AY = _axis(.636, .998, .872, .070, 5), _axis(.178, .856, .5165, .105, 5)

def pack(uv):
    u, y = uv[:, 0], 1 - uv[:, 1]; main = (u > .6) & (y > .17) & (y < .858); nu, ny = np.interp(u, *AU), np.interp(y, *AY); nu = .004 + .992 * nu; ny = .004 + .992 * ny
    left, low = (u < .2), (y > .858); nu, ny = np.where(left, .004 + u * .4, nu), np.where(left, .004 + (y - .36) * .4, ny); nu, ny = np.where(low, .004 + (u - .75) * .4, nu), np.where(low, .925 + (y - .858) * .45, ny); top = ~main & ~left & ~low
    return np.stack([np.where(top, .07 + (u - .28) * .05, nu), 1 - np.where(top, .004 + y * .2, ny)], 1)

def unpack(u, v):
    """Place in the old layout for a place in the new one (main part only)."""
    return np.interp((u - .004) / .992, AU[1], AU[0]), 1 - np.interp((1 - v - .004) / .992, AY[1], AY[0])
