import { lerp } from '../../../sim/math.ts'
import type { V3 } from '../Builder.ts'
import { glazing, flatRoof, wall } from './rooms.ts'
import { SIDES, mixV, type HillSite } from './site.ts'

const steel = { metal: 0.45, rough: 0.5 }, DOUBLE = '#3b434b'
/** Rope between two points that hangs through a little. */
function rope({ B }: HillSite, a: V3, b: V3, sag: number) { let last = a; for (let i = 1; i <= 8; i++) { const t = i / 8, p = mixV(a, b, t); p[1] -= sag * 4 * t * (1 - t); B.beam(last, p, 0.06, 0.06, DOUBLE, steel); last = p } }
function pylon({ B, accent }: HillSite, x: number, z: number, foot: number, top: number) {
  B.beam([x, foot - 1, z], [x, top, z], 0.8, 0.8, '#c5cbd0', { ...steel, round: 12, taper: 0.7 }); B.box([x, top, z], [4.4, 0.3, 0.45], '#c5cbd0', steel); for (const s of SIDES) B.box([x + s * 1.9, top - 0.12, z], [0.3, 0.36, 2.6], accent, { rough: 0.4 })
}
function cabin({ B, accent }: HillSite, at: V3) {
  B.beam([at[0], at[1], at[2]], [at[0], at[1] - 2.0, at[2]], 0.09, 0.09, DOUBLE, steel); B.box([at[0], at[1] - 3.0, at[2]], [1.7, 1.7, 1.9], '#1a2835', { rough: 0.08, metal: 0.62, glow: 0.1 }); for (const y of [-2.08, -3.95]) B.box([at[0], at[1] + y, at[2]], [1.82, 0.22, 2.02], accent, { rough: 0.35 })
}
function chair({ B }: HillSite, at: V3) { B.beam([at[0], at[1], at[2]], [at[0], at[1] - 2.3, at[2] - 0.3], 0.07, 0.07, DOUBLE, steel); B.box([at[0], at[1] - 2.35, at[2]], [1.9, 0.08, 0.5], '#3f6a94', { rough: 0.6 }); B.box([at[0], at[1] - 2.0, at[2] - 0.28], [1.9, 0.6, 0.06], '#3f6a94', { rough: 0.6 }) }
function terminal(site: HillSite, x: number, z: number) {
  const { B, accent } = site, y = Math.max(site.ground(x - 3, z), site.ground(x + 3, z)) + 0.2; B.box([x, y - 1, z], [7, 2.2, 9], '#b0b4b7', { rough: 0.9, kind: 2 })
  for (const s of SIDES) { wall(B, [x + s * 3.2, y, z - 4], [x + s * 3.2, y, z + 1], 3.6, { wall: '#dfe3e6', kind: 6 }); glazing(B, [x + s * 3.2, y, z + 1], [x + s * 3.2, y, z + 4], 3.6) } flatRoof(B, { x, y: y + 3.6, z, w: 7.6, d: 10.4 }, '#59656f', accent); return y + 4.6
}
/** Chair lift or gondola from the out-run up to the start tower, where the place has one. */
export function buildRopeway(site: HillSite) {
  const { lane, design: { lift: kind } } = site; if (!lane || kind === 'slope') return
  const off = lane.x
  const { from, to } = lane, n = 6, y0 = terminal(site, off, from), y1 = terminal(site, off, to)
  const heads: V3[] = [[off, y0, from]]; for (let i = 1; i < n; i++) { const z = lerp(from, to, i / n), g = site.ground(off, z); heads.push([off, g + 9, z]) } heads.push([off, y1, to])
  heads.slice(1, -1).forEach((h) => pylon(site, h[0], h[2], site.ground(h[0], h[2]), h[1]))
  for (let i = 0; i < heads.length - 1; i++) for (const d of SIDES) {
    const a: V3 = [heads[i]![0] + d * 1.9, heads[i]![1], heads[i]![2]], b: V3 = [heads[i + 1]![0] + d * 1.9, heads[i + 1]![1], heads[i + 1]![2]]; rope(site, a, b, 0.9)
    for (const t of kind === 'chair' ? [0.2, 0.55, 0.9] : [d > 0 ? 0.35 : 0.7]) { const at = mixV(a, b, t); at[1] -= 0.9 * 4 * t * (1 - t); (kind === 'chair' ? chair : cabin)(site, at) }
  }
}
/** Inclined lift on a steel girder beside the landing slope, from the out-run to a small station next to the table. */
export function buildSlopeLift(site: HillSite) {
  const { B, accent, lane, design } = site; if (!lane || design.lift !== 'slope') return
  const { x, from } = lane, n = 14, C = '#aab2b8'
  const line = Array.from({ length: n + 1 }, (_, i): V3 => { const u = lerp(from, -4, i / n); return [x, site.ground(x, u) + 2.6, u] }); for (let i = 1; i < n; i++) line[i]![1] = Math.max(line[i]![1], (line[i - 1]![1] + line[i + 1]![1]) / 2)
  for (let i = 0; i < n; i++) { const a = line[i]!, b = line[i + 1]!; for (const d of [-0.8, 0.8]) for (const h of [0, -1.1]) B.beam([a[0] + d, a[1] + h, a[2]], [b[0] + d, b[1] + h, b[2]], 0.16, 0.2, C, steel); for (const d of [-0.8, 0.8]) for (let k = 0; k < 4; k++) { const q = mixV(a, b, k / 4), r = mixV(a, b, (k + 1) / 4), up = k % 2 ? -1.1 : 0; B.beam([q[0] + d, q[1] + up, q[2]], [r[0] + d, r[1] - 1.1 - up, r[2]], 0.08, 0.08, C, steel) } }
  for (let i = 1; i <= n; i += 2) { const [, y, z] = line[i]!, g = site.ground(x, z) - 0.8; for (const d of [-1, 1]) B.beam([x + d * 1.5, g, z], [x + d * 0.8, y - 1.1, z], 0.26, 0.26, C, steel); B.beam([x - 0.9, y - 1.1, z], [x + 0.9, y - 1.1, z], 0.2, 0.2, C, steel) }
  const c = mixV(line[5]!, line[6]!, 0.5); B.box([x, c[1] + 1.4, c[2]], [2, 2.5, 3], '#16232f', { rough: 0.1, metal: 0.6, glow: 0.1 }); for (const y of [0.1, 2.7]) B.box([x, c[1] + y, c[2]], [2.12, 0.2, 3.12], accent, { rough: 0.4 })
  const [, y, z] = line[n]!, g = site.ground(x, z - 4) - 1; B.box([x, (g + y) / 2 - 0.2, z - 4], [5, y - g, 6], '#c9cccd', { rough: 0.86, kind: 2 }); for (const s of SIDES) wall(B, [x + s * 2.3, y, z - 7], [x + s * 2.3, y, z - 1], 3.8, { wall: '#c9cccd', kind: 2 }); wall(B, [x + 2.3, y, z - 7], [x - 2.3, y, z - 7], 3.8, { wall: '#4a5259', kind: 4 }); flatRoof(B, { x, y: y + 3.8, z: z - 3.8, w: 5.6, d: 7.6 }, '#4a5259', accent)
}
