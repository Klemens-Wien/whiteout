import { CLEARED, type Builder, type V3 } from '../Builder.ts'
import { landHalf } from '../geo.ts'
import { bannerBand } from '../signs.ts'
import { railing } from '../stands.ts'
import { DECK_HALF, SIDES, station, stations, type HillSite } from './site.ts'
import type { BufferGeometry } from 'three'

/** Distance before the edge where a textbook push starts (0.3 s). */
const PUSH_MARK: Record<string, number> = { k70: 6.8, k90: 7.3, k120: 7.9, k140: 8.3, k200: 8.9 }
const BACK = 13, FORM = '#b9bdc0', steel = { metal: 0.45, rough: 0.5 }

/** Concrete block under the table with wing walls that hold back the snow of the knoll. */
function block(site: HillSite) {
  const { B, spec } = site, W = DECK_HALF + 0.5, line = stations(site, 0, BACK, 1.3), low = (x: number, z: number) => Math.min(site.ground(x, z), -spec.s) - 1.2, pts: number[] = []
  for (const s of SIDES) for (let i = 0; i < line.length - 1; i++) { const a = line[i]!, b = line[i + 1]!, x = s * W; pts.push(x, a.y - 0.05, a.z, x, low(x, a.z), a.z, x, b.y - 0.05, b.z, x, b.y - 0.05, b.z, x, low(x, a.z), a.z, x, low(x, b.z), b.z) }
  B.mesh(pts, FORM, { rough: 0.88, kind: 2 }); B.box([0, -spec.s / 2 - 0.6, -0.14], [W * 2, spec.s + 1.1, 0.28], FORM, { rough: 0.88, kind: 2 })
  for (const s of SIDES) {
    const out = landHalf(site.p, 0) + 6.5, foot = Math.min(-spec.s, site.ground(s * out, 0)) - 1.4
    B.mesh([s * W, -0.05, -0.1, s * W, foot, -0.1, s * out, -spec.s + 0.5, -0.1, s * out, -spec.s + 0.5, -0.1, s * W, foot, -0.1, s * out, foot, -0.1], FORM, { rough: 0.88, kind: 2 })
    B.beam([s * W, 0, -0.1], [s * out, -spec.s + 0.55, -0.1], 0.3, 0.16, '#d9dde0', { rough: 0.6 }); railing(B, [[s * W, 0.02, -0.1], [s * (W + (out - W) / 3), -(spec.s - 0.5) / 3, -0.1], [s * (W + ((out - W) * 2) / 3), (-(spec.s - 0.5) * 2) / 3, -0.1], [s * out, -spec.s + 0.52, -0.1]], 1.05)
  }
}
/** Door, hose reel and cable tray on the side wall. */
function service(site: HillSite) {
  const { B } = site, x = -site.side * (DECK_HALF + 0.56); if (site.ground(x * 1.3, -6) > -2.2) return
  B.box([x, station(site, 6).y - 1.55, -6], [0.1, 2.1, 1], '#5a646d', steel); B.box([x, station(site, 6).y - 0.35, -6], [0.3, 0.12, 1.4], '#dfe3e6', { rough: 0.5 }); for (const y of [-0.5, -0.72]) B.beam([x, station(site, 1).y + y, -1], [x, station(site, BACK).y + y, station(site, BACK).z], 0.1, 0.1, '#78818a', steel)
}
/** A small fir branch stuck into the snow: stem and pairs of needles that get shorter towards the tip. */
function twig(B: Builder, p: V3, way: V3) {
  const pts: number[] = [], n = 8, tri = (a: V3, b: V3, c: V3) => { pts.push(...a, ...b, ...c, ...a, ...c, ...b) }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.6) / n, at: V3 = [p[0] + way[0] * t, p[1] + way[1] * t, p[2] + way[2] * t], l = 0.15 * (1.08 - t * 0.8), up = 0.07
    for (const s of SIDES) { tri([at[0], at[1] - 0.02, at[2]], [at[0] + s * l, at[1] + up, at[2] + 0.02], [at[0], at[1] + 0.022, at[2]]); tri([at[0], at[1] - 0.02, at[2]], [at[0] + 0.01, at[1] + up, at[2] + s * l * 0.8], [at[0], at[1] + 0.022, at[2]]) }
  }
  B.mesh(pts, '#2c5a35', { rough: 1, glow: CLEARED }); B.beam(p, [p[0] + way[0], p[1] + way[1], p[2] + way[2]], 0.018, 0.018, '#4a3626', { rough: 1, glow: CLEARED })
}
/** Steel lip, lights, fir twigs and the marks an athlete looks for. */
function lip(site: HillSite) {
  const { B, spec, hill } = site, mark = PUSH_MARK[spec.id] ?? 7.6
  B.box([0, -0.035, 0.03], [2.66, 0.09, 0.1], '#4a525a', steel); for (const s of SIDES) B.box([s * 2.0, 0.04, -0.5], [1.1, 0.05, 1], '#aeb5bb', { ...steel, glow: CLEARED })
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), z = -0.3 - (k / 16) * mark; twig(B, [s * (0.72 + (k % 4) * 0.05), hill.inrun(-z).y + 0.04, z], [s * (0.05 + (k % 3) * 0.05), 0.3 + (k % 5) * 0.02, -0.1 + (k % 4) * 0.05]) }
  const y = hill.inrun(mark).y; for (const [x, w] of [[-0.85, 0.88], [0.85, 0.88], [0, 0.13]] as const) B.box([x, y + 0.058, -mark], [w, 0.012, 0.16], '#1550b4', { rough: 0.6, glow: CLEARED })
  for (const q of [8, 18]) { const t = station(site, q); for (const s of SIDES) { B.beam([s * 1.45, t.y + 0.5, t.z], [s * 1.45, t.y + 1.0, t.z], 0.06, 0.06, '#2b3138', steel); B.box([s * 1.43, t.y + 0.92, t.z], [0.16, 0.2, 0.14], '#e8a020', { rough: 0.5 }) } }
}
/** Stepped platform of the coaches beside the table, on steel legs, with sponsor boards. */
function coaches(site: HillSite): BufferGeometry {
  const { B, spec } = site, s = -site.side as 1 | -1, x0 = s * (DECK_HALF + 6.2), top = -spec.s + 0.7, zA = 2, len = 11
  for (let i = 0; i < 4; i++) {
    const x = x0 + s * i * 1.2, y = top + i * 0.6; B.box([x, y - 0.06, zA + len / 2], [1.2, 0.12, len], '#98a0a7', { ...steel, glow: CLEARED }); B.box([x - s * 0.6, y - 0.34, zA + len / 2], [0.06, 0.5, len], '#6d767f', steel)
    for (const z of [0.3, len / 2, len - 0.3]) B.beam([x, site.ground(x, zA + z) - 0.6, zA + z], [x, y - 0.1, zA + z], 0.14, 0.14, '#6d767f', steel); for (let q = 0; q < 5; q++) site.coaches.push({ p: [x, y, zA + 1 + q * 2.1 + (i % 2) * 0.8], yaw: (s * -Math.PI) / 2 + 0.35 * s, s: 1 })
  }
  const front = x0 - s * 0.6, back = x0 + s * 4.2; railing(B, Array.from({ length: 6 }, (_, i): V3 => [front, top, zA + (len * i) / 5]), 1.1); railing(B, Array.from({ length: 6 }, (_, i): V3 => [back, top + 1.8, zA + (len * i) / 5]), 1.1)
  for (const z of [zA, zA + len]) { B.beam([front, top + 1.1, z], [back, top + 2.9, z], 0.06, 0.06, '#c7cdd2', steel); B.beam([front, top - 0.1, z], [back, top + 1.7, z], 0.12, 0.3, '#6d767f', steel) }
  const line: V3[] = [[front - s * 0.05, top - 1.0, zA], [front - s * 0.05, top - 1.0, zA + len]]; return bannerBand(s > 0 ? line : line.reverse(), 0.9, 5.1, 2)
}
/** Take-off table with everything around it. Returns the sponsor boards. */
export function buildTable(site: HillSite): BufferGeometry[] {
  block(site); service(site); lip(site); const W = DECK_HALF + 0.4
  if (site.design.tableName) for (const s of SIDES) { const c = station(site, 9.4); site.signs.push({ p: [s * (DECK_HALF + 0.56), c.y - 1.7, c.z], w: 7.2, yaw: (s * Math.PI) / 2 }) }
  return [coaches(site), bannerBand([[-W, -1.15, 0.09], [W, -1.15, 0.09]], 0.95, 5.1, 1)]
}
