import { lerp } from '../../../sim/math.ts'
import { CLEARED, type Builder, type V3 } from '../Builder.ts'
import { railing } from '../stands.ts'
import type { Plot } from './judges.ts'
import { terrace, wall, zigzag } from './rooms.ts'
import { DECK_HALF, SIDES, inrunTop, mixV, station, type HillSite, type Sign } from './site.ts'
import type { Top } from './tower.ts'
import { SAIL } from './veil.ts'

const steel = { metal: 0.45, rough: 0.5 }, GLASS = '#1a2835', pane = { rough: 0.08, metal: 0.62, glow: 0.14 }, GRATE = { ...steel, glow: CLEARED }
const BRIDGE = '#5f93b4', CREAM = '#d9d2bf', CONCRETE = { rough: 0.88, kind: 2 }

/** Row of windows in one coloured frame. The wall runs along x or z, `out` points away from it. */
interface Band { at: V3; w: number; h: number; n: number; along: 'x' | 'z'; out: 1 | -1 }
function windows(B: Builder, { at: [x, y, z], w, h, n, along, out }: Band, frame: string) {
  const flat = along === 'x', put = (o: number, up: number, size: [number, number, number], color: string, look: object) => B.box(flat ? [x + o, y + up, z + out * size[2] * 0.5] : [x + out * size[2] * 0.5, y + up, z + o], flat ? size : [size[2], size[1], size[0]], color, look)
  put(0, 0, [w, h, 0.1], frame, { rough: 0.45 })
  for (let k = 0; k < n; k++) put(((k + 0.5) / n - 0.5) * w, 0, [w / n - 0.16, h - 0.2, 0.14], GLASS, pane)
  put(0, -h / 2 - 0.05, [w + 0.24, 0.07, 0.26], '#c9ced2', steel)
}
/** Storey whose panes lean outwards, all round in coloured steel. */
function crown(B: Builder, o: { x: number; z: number; y: number; w: number; d: number; h: number; lean: number }, frame: string) {
  const { x, z, y, w, d, h, lean } = o, ring = (g: number, up: number): V3[] => [[x - w / 2 - g, up, z - d / 2 - g], [x + w / 2 + g, up, z - d / 2 - g], [x + w / 2 + g, up, z + d / 2 + g], [x - w / 2 - g, up, z + d / 2 + g]], low = ring(0.25, y), high = ring(lean, y + h)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, [a, b, c, e] = [low[i]!, low[j]!, high[j]!, high[i]!]; B.mesh([...a, ...b, ...c, ...a, ...c, ...e], GLASS, pane)
    const n = Math.round((i % 2 ? d : w) / 0.95); for (let k = 0; k <= n; k++) B.beam(mixV(a, b, k / n), mixV(e, c, k / n), 0.1, 0.14, frame, { rough: 0.45 })
    for (const t of [0, 0.72, 1]) B.beam(mixV(a, e, t), mixV(b, c, t), t === 0.72 ? 0.07 : 0.2, t === 0.72 ? 0.07 : 0.3, frame, { rough: 0.45 })
  }
  B.box([x, y - 0.1, z], [w + 0.6, 0.24, d + 0.6], frame, { rough: 0.5 }); B.box([x, y + h + 0.16, z], [w + lean * 2 + 0.7, 0.16, d + lean * 2 + 0.7], '#aab1b7', { ...steel, kind: 4 })
}
/** Shingled gallery that sticks out of the wall towards hill and valley. */
function gallery(B: Builder, down: number, y: number, [w, d]: [number, number], c: { wall: string; kind: number }) {
  const x = down * 1.5, X = w / 2, Z = d / 2; B.box([x, y - 0.1, 0], [w, 0.24, d], '#6b4a38', { rough: 0.85 })
  for (const s of SIDES) B.box([x + s * X, y + 0.45, 0], [0.16, 1.25, d], c.wall, { rough: 0.88, kind: c.kind }); B.box([x, y + 0.45, Z], [w, 1.25, 0.16], c.wall, { rough: 0.88, kind: c.kind })
  for (const s of SIDES) B.box([x + s * X, y + 1.1, 0], [0.3, 0.08, d + 0.2], '#d3d7da', { rough: 0.5 }); B.box([x, y + 1.1, Z], [w + 0.2, 0.08, 0.3], '#d3d7da', { rough: 0.5 })
}
/** Judges' tower of the Kulm: seven storeys in weathered shingles, blue frames, one leaning glass storey, stepped galleries, a cabin and a footbridge at half height. */
export function shingle({ B, design: { judgesClad: c }, accent }: HillSite, { foot, down }: Plot) {
  const X = 3.5, Z = 3.4, skin = { rough: 0.88, kind: c.kind }, f = foot + 0.6, mid = f + 8.6, up = mid + 2.9, DARK = '#5d483c'
  B.box([0, f + 3.6, 0], [X * 2, 10.4, Z * 2], c.wall, skin); gallery(B, down, f + 1.4, [6.6, 9.4], { wall: c.wall, kind: c.kind }); gallery(B, down, f + 4.5, [8.2, 9.4], { wall: DARK, kind: c.kind })
  for (const [y, z] of [[f + 3, 1.2], [f + 6.4, 0.6], [f + 7.6, -1.2]] as const) windows(B, { at: [down * X, y, z], w: 2, h: 1.05, n: 3, along: 'z', out: down }, c.frame)
  for (const [y, x] of [[f + 2.9, -1], [f + 6.3, 1.2], [f + 7.5, -1.6]] as const) windows(B, { at: [x, y, Z], w: 2.2, h: 1.1, n: 3, along: 'x', out: 1 }, c.frame)
  crown(B, { x: 0, z: 0, y: mid, w: X * 2, d: Z * 2, h: 2.6, lean: 1 }, c.frame)
  B.box([0, up + 3.4, 0], [X * 2 + 1.2, 6.8, Z * 2 + 1.2], c.wall, skin); B.box([0, up + 5.3, 0], [X * 2 + 1.3, 1.6, Z * 2 + 1.3], DARK, skin)
  for (const [y, w, n] of [[up + 1.5, 2.6, 4], [up + 3.7, 3, 5]] as const) for (const o of [-1.8, 1.8]) { windows(B, { at: [o, y, Z + 0.6], w, h: 1.15, n, along: 'x', out: 1 }, c.frame); windows(B, { at: [down * (X + 0.6), y, o], w, h: 1.15, n, along: 'z', out: down }, c.frame) }
  B.box([0, up + 4.45, 0.3], [X * 2 + 2.1, 0.12, Z * 2 + 2], '#cfd4d7', { rough: 0.5 }); const roof = up + 6.8; B.box([0, roof + 0.08, 0], [X * 2 + 1.5, 0.18, Z * 2 + 1.5], c.roof, { rough: 0.6 })
  B.box([-down * 1.5, roof + 1.5, -1.1], [4.6, 2.9, 4.6], DARK, skin); B.box([-down * 1.5, roof + 3, -1.1], [5, 0.16, 5], c.roof, { rough: 0.6 }); windows(B, { at: [-down * 1.5, roof + 1.7, 1.2], w: 3.4, h: 1.2, n: 4, along: 'x', out: 1 }, c.frame)
  railing(B, [[-X - 0.4, roof + 0.2, Z + 0.4], [-X / 2, roof + 0.2, Z + 0.4], [0, roof + 0.2, Z + 0.4], [X / 2, roof + 0.2, Z + 0.4], [X + 0.4, roof + 0.2, Z + 0.4]], 1.1); railing(B, [[down * (X + 0.4), roof + 0.2, Z + 0.4], [down * (X + 0.4), roof + 0.2, 0], [down * (X + 0.4), roof + 0.2, -Z - 0.4]], 1.1); B.box([0, roof - 0.35, Z + 0.68], [5.4, 0.7, 0.1], accent, { rough: 0.4 })
  annexe({ B, down, y: mid + 0.2, foot, X, Z }, c)
}
/** Cabin on the uphill side with a flat roof on timbers, steel bridge to the slope, two slanting struts. */
function annexe({ B, down, y, foot, X, Z }: { B: Builder; down: 1 | -1; y: number; foot: number; X: number; Z: number }, c: { wall: string; kind: number }) {
  const x = -down * (X + 2.4), skin = { rough: 0.88, kind: c.kind }, x1 = -down * (X + 12); B.box([x, y + 1.4, -1.8], [4.6, 2.8, 4.2], c.wall, skin); B.box([x, y + 2.95, -1.8], [5.6, 0.18, 5.2], '#c9c6bb', { rough: 0.7 }); B.box([x, foot + 3, -1.8], [3.6, y - foot - 2 + 6, 3.4], c.wall, skin)
  for (const k of [-1.2, 0.2]) B.box([x + k, y + 1.7, 0.34], [1, 1, 0.1], GLASS, pane); B.box([x + 1.5, y + 1.05, 0.34], [0.95, 2.1, 0.1], '#e8ebec', { rough: 0.5 })
  B.beam([-down * X, y - 0.1, 1.6], [x1, y + 1.4, 1.6], 2, 0.16, '#98a0a7', GRATE)
  for (const s of SIDES) { const z = 1.6 + s; B.beam([-down * X, y - 0.3, z], [x1, y + 1.2, z], 0.14, 0.3, BRIDGE, steel); railing(B, Array.from({ length: 6 }, (_, i): V3 => [lerp(-down * X, x1, i / 5), y + lerp(0, 1.5, i / 5), z]), 1.1); for (const t of [0.45, 0.8]) B.beam([lerp(-down * X, x1, t), foot - 3, z], [lerp(-down * X, x1, t), y + t * 1.5 - 0.3, z], 0.22, 0.22, BRIDGE, steel) }
  for (const z of [Z - 0.5, -Z + 0.4]) B.beam([-down * (X + 5), y + 0.4, z], [-down * X, y + 6.4, z], 0.3, 0.42, CREAM, { rough: 0.7 })
}
/** Start house of the Kulm: a long timber house on concrete legs that stands across the in-run, blue glass at the corner, terrace on the roof. */
export function bridge(site: HillSite, t: Top): Sign {
  const { B, ground, design: { clad: c, skin } } = site, z = t.z - 3.4, y = t.y + 3.6, D = 7.4, H = 3.7, right = -15.5, left = 6.4, wood = { rough: 0.85, kind: c.kind }
  for (const x of [-4.6, 4.6]) { const low = Math.min(ground(x, z - 3), ground(x, z + 3)) - 1.5; B.box([x, (low + y) / 2, z], [0.9, y - low, D - 0.6], skin, CONCRETE) }
  for (const d of [-2.8, 0, 2.8]) B.box([0, y - 0.5, z + d], [9.6, 0.9, 0.7], skin, CONCRETE); B.box([(right + left) / 2, y + 0.1, z], [left - right, 0.35, D + 0.7], skin, CONCRETE)
  { const low = Math.min(ground(-11, z - 3), ground(-11, z + 3)) - 1.5; B.box([-10.6, (low + y) / 2, z - 0.6], [8.6, y - low, D - 2], skin, CONCRETE) }
  B.box([(right + left) / 2, y + H / 2 + 0.3, z], [left - right, H, D], c.wall, wood); B.box([-11, y + H / 2 + 0.3, z - D * 0.75], [9, H, D * 0.8], c.wall, wood)
  for (const [x, w, n] of [[0, 8.6, 7], [-8.6, 4, 3]] as const) windows(B, { at: [x, y + 2.3, z + D / 2], w, h: 1.7, n, along: 'x', out: 1 }, c.frame)
  crown(B, { x: right + 1.5, z: z + D / 2 - 1.5, y: y + 0.4, w: 3.1, d: 3.1, h: H - 0.4, lean: 0.25 }, c.frame); for (const s of [-1.4, 1.4]) windows(B, { at: [left, y + 2.3, z + s], w: 1.3, h: 1.3, n: 1, along: 'z', out: 1 }, c.frame)
  const top = y + H + 0.3; B.box([(right + left) / 2, top + 0.1, z], [left - right + 0.5, 0.2, D + 0.5], c.roof, { rough: 0.6 }); for (const s of SIDES) B.box([(right + left) / 2, top + 0.18, z + s * (D / 2 + 0.25)], [left - right + 0.6, 0.3, 0.1], c.frame, { rough: 0.45 }); for (const x of [right - 0.25, left + 0.25]) B.box([x, top + 0.18, z], [0.1, 0.3, D + 0.6], c.frame, { rough: 0.45 })
  railing(B, Array.from({ length: 9 }, (_, i): V3 => [lerp(right, left, i / 8), top + 0.2, z + D / 2]), 1.1, c.frame); railing(B, [[left, top + 0.2, z + D / 2], [left, top + 0.2, z], [left, top + 0.2, z - D / 2]], 1.1, c.frame)
  for (const x of [-3, 0, 3]) { B.box([x, y - 0.75, z + D / 2 - 0.9], [1.6, 0.12, 0.4], '#fff3dc', { glow: 1, rough: 0.4 }) }
  terrace(B, { x: 0, y: t.y + 0.02, z: t.z - 1.6, w: 8, d: 5 }); wall(B, [4.2, t.y, z - D / 2], [-4.2, t.y, z - D / 2], 3.2, { wall: '#4c545b', kind: 5 })
  zigzag(B, { x: left + 3.4, z: z + 0.6, foot: ground(left + 3.4, z) - 0.2, top: y + 0.3 }, 2.6); fence(site); return { p: [0, y - 0.35, z + 3.18], w: 6.4, yaw: 0 }
}
/** Weathered boards on the athlete's left beside the gates, steel steps on the right. */
function fence(site: HillSite) {
  const { B } = site, q0 = inrunTop(site) - 2, x = DECK_HALF + 0.75
  for (let i = 0; i < 12; i++) {
    const a = station(site, q0 - i * 2.6), b = station(site, q0 - (i + 1) * 2.6); B.beam([x + 0.14, a.y - 1.6, a.z], [x + 0.14, a.y + 2.5, a.z], 0.18, 0.18, '#59616a', steel)
    for (let k = 0; k < 6; k++) B.beam([x, a.y - 0.3 + k * 0.46, a.z], [x, b.y - 0.3 + k * 0.46, b.z], 0.06, 0.38, k % 2 ? '#847a6e' : '#776d62', { rough: 0.9 })
  }
}
/** Bright nets on tall lattice masts that lean away from the slope. The upper edge sags from mast to mast. */
export function sails({ B, veil, ground }: HillSite, line: V3[], s: 1 | -1) {
  const LOW = 0.6, HIGH = 14.5, LEAN = 0.2, C = '#b4bbc1', look = { kind: SAIL, color: '#1450b8' }, at = ([x, y, z]: V3, h: number): V3 => [x + s * h * LEAN, y + h, z], n = 4
  for (const p of line) {
    const g = ground(p[0], p[2]) - 1 - p[1], foot = at(p, g), head = at(p, HIGH + 1.4); B.box([foot[0], foot[1] + 0.6, foot[2]], [1.5, 1.3, 1.5], '#aeb2b5', { rough: 0.9, kind: 2 }); B.truss(foot, head, 0.62, C, Math.round((HIGH - g) / 1.3), 0.09)
    const anchor: V3 = [p[0] + s * 11, ground(p[0] + s * 11, p[2]) - 0.2, p[2]]; B.beam(at(p, HIGH), anchor, 0.045, 0.045, '#59626b', steel)
  }
  for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k < n; k++) {
    const a = mixV(line[i]!, line[i + 1]!, k / n), b = mixV(line[i]!, line[i + 1]!, (k + 1) / n), sag = (t: number) => HIGH - 1.5 * 4 * t * (1 - t), ha = sag(k / n), hb = sag((k + 1) / n)
    veil.pane(at(a, LOW), at(b, LOW), at(b, hb), at(a, ha), look); B.beam(at(a, ha), at(b, hb), 0.06, 0.06, '#12479c', { rough: 0.7 }); B.beam(at(a, LOW), at(b, LOW), 0.05, 0.05, '#12479c', { rough: 0.7 })
  }
}
