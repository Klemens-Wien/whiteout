import type { BufferGeometry } from 'three'
import { lerp, smoothstep } from '../../../sim/math.ts'
import { CLEARED, type Builder, type V3 } from '../Builder.ts'
import { hillEnd, landHalf, noise2 } from '../geo.ts'
import { ribbon } from '../groomed.ts'
import { bannerBand } from '../signs.ts'
import { floodMast, railing } from '../stands.ts'
import { SIDES, edge, type HillSite } from './site.ts'
import { sails } from './kulm.ts'
import { NET, SCREEN } from './veil.ts'

const steel = { metal: 0.45, rough: 0.5 }, RAIL = '#c7cdd2'
/** Prepared landing slope. The shoulders are lumpy where the groomer pushes the snow aside. */
export function landing(site: HillSite): BufferGeometry {
  const { hill, p } = site, rows = []
  for (let u = 0; u <= hillEnd(p); u += u < hill.xU + 10 ? 1.5 : 2.5) rows.push({ x: 0, y: hill.landY(u) + 0.02, z: u, rx: 1, rz: 0, half: landHalf(p, u), s: hill.landDist(u) })
  const g = ribbon(rows, 14, 1.8, 0.9), at = g.getAttribute('position')
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i), rim = smoothstep(landHalf(p, z) - 2.4, landHalf(p, z) + 0.4, Math.abs(x)); if (rim > 0 && z > 3) at.setY(i, at.getY(i) + rim * (0.1 + 0.2 * noise2(x * 0.45, z * 0.22) + 0.1 * noise2(x * 1.1 + 9, z * 0.7))) }
  g.computeVertexNormals(); return g
}
/** Paint of the side wall: blue up to the K-point, red up to the hill size. */
const markOf = ({ hill }: HillSite, u: number) => (u < hill.xP || u > hill.xL ? undefined : u < hill.xK ? '#1550b4' : '#c4202c')
/** Low boards along the slope, safety net on posts behind them. */
function guards(site: HillSite) {
  const { B, hill, p, veil, accent, design: { guard } } = site
  for (const s of SIDES) {
    const line: V3[] = []; for (let u = 5; u <= Math.min(hill.xU + 24, hillEnd(p) - 2); u += 3) line.push(edge(site, u, s, 0.6))
    for (let i = 0; i < line.length - 1; i++) { const [a, b] = [line[i]!, line[i + 1]!], paint = guard.marks && markOf(site, (a[2] + b[2]) / 2); B.beam([a[0], a[1] + 0.34, a[2]], [b[0], b[1] + 0.34, b[2]], 0.05, 0.62, paint ?? guard.color, { rough: 0.6, kind: paint ? 0 : guard.kind }); B.beam([a[0], a[1] + 0.67, a[2]], [b[0], b[1] + 0.67, b[2]], guard.marks ? 0.2 : 0.09, 0.07, guard.marks ? paint ?? '#dfe3e6' : accent, { rough: 0.4, glow: CLEARED }) }
    if (guard.bare) continue
    const net: V3[] = []; for (let u = 9; u <= hill.xL + 6; u += 4) net.push(edge(site, u, s, 0.95))
    veil.band(net, 0.1, 2.3, { kind: NET, color: '#1d4f8f' }); for (const n of net) B.beam([n[0], n[1] - 0.6, n[2]], [n[0] + s * 0.18, n[1] + 2.4, n[2]], 0.07, 0.07, '#e6eaed', { ...steel, round: 6 }); for (let i = 0; i < net.length - 1; i++) B.beam([net[i]![0], net[i]![1] + 2.3, net[i]![2]], [net[i + 1]![0], net[i + 1]![1] + 2.3, net[i + 1]![2]], 0.04, 0.04, '#e6eaed', steel)
  }
}
/** Steps for the course workers with a hand rail. */
function workers(site: HillSite) {
  const { B, hill } = site, s = -site.side, pts: number[] = [], rail: V3[] = []
  for (let u = 6; u < hill.xU - 4;) { const dy = Math.max(0.06, hill.landY(u) - hill.landY(u + 0.36)), x0 = edge(site, u, s, 1.7)[0], x1 = edge(site, u, s, 2.8)[0], y = hill.landY(u) + 0.12, n = u + 0.36; pts.push(x0, y, u, x0, y, n, x1, y, n, x0, y, u, x1, y, n, x1, y, u, x0, y, n, x0, y - dy, n, x1, y - dy, n, x0, y, n, x1, y - dy, n, x1, y, n); u = n }
  if (s < 0) for (let i = 0; i < pts.length; i += 9) for (let k = 0; k < 3; k++) { const t = pts[i + 3 + k]!; pts[i + 3 + k] = pts[i + 6 + k]!; pts[i + 6 + k] = t }
  B.mesh(pts, '#98a0a7', { ...steel, glow: CLEARED }); for (let u = 6; u <= hill.xU - 4; u += 3) { const e = edge(site, u, s, 2.85); rail.push([e[0], e[1] + 0.1, e[2]]) } railing(B, rail, 1.05, RAIL)
}
/** Mast with a slim tapered tube and rows of LED lamps that look at `to`. */
function tubeMast(B: Builder, foot: V3, top: number, to: V3): V3 {
  const [x, y, z] = foot, dx = to[0] - x, dz = to[2] - z, n = Math.hypot(dx, dz) || 1, fx = dx / n, fz = dz / n, yaw = Math.atan2(fx, fz), tilt = Math.atan2(top - to[1], n) * 0.7
  B.beam([x, y - 1, z], [x, y + 0.7, z], 1.7, 1.7, '#aeb2b5', { round: 14, rough: 0.9, kind: 2 }); B.beam([x, y, z], [x, top, z], 0.72, 0.72, '#c9ced2', { ...steel, round: 12, taper: 0.45 })
  B.within([x, top, z], yaw, () => {
    for (const h of [0.2, 1.35, 2.5]) B.box([0, h, 0.32], [5.2, 0.14, 0.14], '#8a939b', steel); for (const s of [-1.9, 0, 1.9]) B.beam([s, 0, 0.3], [s, 2.7, 0.3], 0.1, 0.1, '#8a939b', steel); B.box([0, -0.15, 0.1], [4.6, 0.08, 1], '#8a939b', { ...steel, glow: CLEARED })
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const o = -2.15 + k * 0.86, h = 0.35 + r * 1.12; B.box([o, h, 0.55], [0.74, 0.62, 0.16], '#2f363d', { rot: [tilt, 0, 0], ...steel }); B.box([o, h - Math.sin(tilt) * 0.09, 0.55 + Math.cos(tilt) * 0.1], [0.66, 0.54, 0.04], '#fff6e6', { rot: [tilt, 0, 0], glow: 1, rough: 0.25 }) }
  })
  return [x + fx * 0.6, top + 1.4, z + fz * 0.6]
}
/** Mast that bends over the slope like a fishing rod. */
function arcMast(B: Builder, foot: V3, top: number, to: V3): V3 {
  const [x, y, z] = foot, dx = to[0] - x, dz = to[2] - z, n = Math.hypot(dx, dz) || 1, H = top - y, reach = Math.min(6.5, n * 0.4), at = (t: number): V3 => [x + (dx / n) * reach * t * t, y + H * (1 - (1 - t) ** 1.35 * 1), z + (dz / n) * reach * t * t]
  B.beam([x, y - 1, z], [x, y + 0.6, z], 1.8, 1.8, '#aeb2b5', { round: 14, rough: 0.9, kind: 2 }); for (let i = 0; i < 9; i++) B.beam(at(i / 9), at((i + 1) / 9), lerp(0.75, 0.32, i / 9), 0.4, '#dfe4e7', { ...steel, round: 12, taper: 0.94 })
  const head = at(1), yaw = Math.atan2(dx, dz); B.within(head, yaw, () => { B.box([0, 0.1, 0.4], [5.6, 0.3, 1.3], '#dfe4e7', { rough: 0.45 }); for (let k = 0; k < 6; k++) for (const d of [0.05, 0.65]) B.box([-2.3 + k * 0.92, -0.1, d], [0.78, 0.1, 0.48], '#fff6e6', { rot: [0.35, 0, 0], glow: 1, rough: 0.25 }) })
  return [head[0], head[1] - 0.2, head[2]]
}
const MASTS = { tube: tubeMast, arc: arcMast, lattice: floodMast }
function lights(site: HillSite) {
  const { B, hill, p } = site, spots: [number, number][] = [[-p.topU * 0.62, 11], [-p.topU * 0.22, 12], [hill.xK * 0.34, 15], [hill.xK * 0.72, 17], [hill.xU + 4, 22]]
  for (const [u, off] of spots) for (const s of SIDES) {
    if (u > hillEnd(p)) continue; let x = s * ((u > 0 ? landHalf(p, u) : 3) + off); for (let k = 0; k < 5 && site.blocked(x, u); k++) x += s * 7
    if (site.blocked(x, u)) continue
    const g = site.ground(x, u), surf = u > 0 ? hill.landY(u) : hill.inrun(-u).y; site.lamps.push(MASTS[site.design.masts](B, [x, g, u], Math.max(g + 14, surf + 21), [0, surf, u + 8]))
  }
}
/** Wind gauges, small flags, snow lances and hydrants. */
function field(site: HillSite) {
  const { B, hill } = site
  for (const f of [0.08, 0.36, 0.64, 0.92, 1.2]) for (const s of SIDES) { const e = edge(site, hill.xK * f, s, 1.35), h = 3; B.beam([e[0], e[1] - 0.5, e[2]], [e[0], e[1] + h, e[2]], 0.05, 0.05, '#e6eaed', { ...steel, round: 6 }); site.flags.push({ p: [e[0], e[1] + h, e[2]], h }) }
  for (const f of [0.2, 0.55, 0.85]) { const e = edge(site, hill.xK * f, site.side, 3.4); B.beam([e[0], e[1] - 1, e[2]], [e[0], e[1] + 5.4, e[2]], 0.09, 0.09, '#cfd5da', { ...steel, round: 8 }); B.beam([e[0] - 0.5, e[1] + 5.3, e[2]], [e[0] + 0.5, e[1] + 5.3, e[2]], 0.05, 0.05, '#cfd5da', steel); for (const s of SIDES) B.box([e[0] + s * 0.5, e[1] + 5.5, e[2]], [0.12, 0.3, 0.12], '#2b3138', steel); B.box([e[0], e[1] + 1.3, e[2]], [0.4, 0.55, 0.25], '#dfe3e6', { rough: 0.5 }) }
  for (const f of [0.12, 0.42, 0.72, 1.02, 1.32]) { const u = hill.xK * f, e = edge(site, u, -site.side, 4.6); if (site.blocked(e[0], u)) continue; const g = site.ground(e[0], u), lean = site.side * 2.6; B.beam([e[0], g - 0.5, u], [e[0], g + 1.4, u], 0.3, 0.3, '#e0a51c', { round: 8, rough: 0.5 }); B.beam([e[0], g + 1.2, u], [e[0] + lean, g + 9.5, u + 0.4], 0.1, 0.1, '#d5dade', { ...steel, round: 6 }); B.box([e[0] + lean, g + 9.6, u + 0.4], [0.4, 0.22, 0.3], '#2b3138', steel) }
}
/** Scaffold with a camera and its operator. */
function cameraTower(site: HillSite, x: number, z: number, deck: number) {
  const { B } = site, g = site.ground(x, z), top = Math.max(g + 2.2, deck); if (site.blocked(x, z)) return
  B.truss([x, g - 0.4, z], [x, top, z], 1.7, '#a4adb5', Math.max(2, Math.round((top - g) / 1.9)), 0.07); B.box([x, top + 0.05, z], [2.6, 0.1, 2.6], '#98a0a7', { ...steel, glow: CLEARED }); railing(B, [[x - 1.25, top, z - 1.25], [x + 1.25, top, z - 1.25], [x + 1.25, top, z + 1.25], [x - 1.25, top, z + 1.25], [x - 1.25, top, z - 1.25]], 1.05)
  const s = -Math.sign(x); B.beam([x + s * 0.5, top, z], [x + s * 0.5, top + 1.35, z], 0.12, 0.3, '#22272d', steel); B.box([x + s * 0.65, top + 1.5, z], [0.75, 0.3, 0.26], '#22272d', { rough: 0.5 }); B.box([x + s * 1.1, top + 1.5, z], [0.24, 0.24, 0.22], '#11151a', { rough: 0.15, metal: 0.5 }); site.coaches.push({ p: [x - s * 0.1, top + 0.1, z], yaw: (s * Math.PI) / 2, s: 1 })
}
type ScreenBuilder = (site: HillSite, line: V3[], s: 1 | -1) => void
const CLOTH = { kind: SCREEN, color: '#3c5a78' }, POST = '#9aa3ab'
/** Slim posts with a net between them. */
const tubeScreen: ScreenBuilder = (site, line) => {
  const { B, veil } = site; veil.band(line, 0.8, 9.4, CLOTH)
  line.forEach((a, i) => { const g = site.ground(a[0], a[2]); B.beam([a[0], g - 1, a[2]], [a[0], a[1] + 9.8, a[2]], 0.28, 0.28, POST, { ...steel, round: 10, taper: 0.7 }); const b = line[i + 1]; if (b) for (const h of [0.8, 5.1, 9.4]) B.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.05, 0.05, POST, steel) })
}
/** Dark timber wall with bent steel frames that reach out over it and carry nets. */
const leanScreen: ScreenBuilder = (site, line, s) => {
  const { B, veil } = site, head = line.map(([x, y, z]): V3 => [x - s * 2.6, y + 13.4, z]), color = '#4d6158'
  line.forEach((a, i) => {
    const g = site.ground(a[0], a[2]), knee: V3 = [a[0], a[1] + 8.6, a[2]], b = line[i + 1]; B.beam([a[0], g - 1, a[2]], knee, 0.3, 0.36, color, steel); B.beam(knee, head[i]!, 0.22, 0.3, color, steel); B.beam([a[0] + s * 3.4, site.ground(a[0] + s * 3.4, a[2]) - 0.6, a[2]], [a[0], a[1] + 6, a[2]], 0.18, 0.18, color, steel)
    if (!b) return
    const low = Math.min(g, site.ground(b[0], b[2])) - 0.4, n = Math.round((a[1] + 4.8 - low) / 0.42); for (let k = 0; k < n; k++) B.beam([a[0] - s * 0.2, low + (k + 0.5) * 0.42, a[2]], [b[0] - s * 0.2, low + (k + 0.5) * 0.42 + b[1] - a[1], b[2]], 0.07, 0.35, k % 2 ? '#5a4636' : '#4c3b2e', { rough: 0.85 })
    B.beam(head[i]!, head[i + 1]!, 0.12, 0.12, color, steel); B.beam(knee, [b[0], b[1] + 8.6, b[2]], 0.12, 0.12, color, steel)
  })
  veil.band(line, 4.9, 8.6, CLOTH)
}
/** Large nets that hang between tall lattice pylons. */
const pylonScreen: ScreenBuilder = (site, line) => {
  const { B, veil } = site, at = line.filter((_, i) => i % 3 === 0); if (at.length < 2) return
  const legs = 0.75, C = '#b7bec4'
  for (const [x, y, z] of at) {
    const g = site.ground(x, z) - 0.8, top = y + 19; B.box([x, g + 0.7, z], [2.4, 1.6, 2.4], '#aeb2b5', { rough: 0.9, kind: 2 })
    for (const a of SIDES) for (const b of SIDES) B.beam([x + a * legs, g, z + b * legs], [x + a * 0.5, top, z + b * 0.5], 0.16, 0.16, C, steel)
    const n = Math.round((top - g) / 1.9); for (let k = 0; k < n; k++) { const y0 = lerp(g, top, k / n), y1 = lerp(g, top, (k + 1) / n), d = k % 2 ? 1 : -1; for (const e of SIDES) { B.beam([x - d * 0.66, y0, z + e * 0.66], [x + d * 0.62, y1, z + e * 0.62], 0.07, 0.07, C, steel); B.beam([x + e * 0.66, y0, z + d * 0.66], [x + e * 0.62, y1, z - d * 0.62], 0.07, 0.07, C, steel) } }
  }
  veil.band(at, 5, 18, CLOTH); for (const h of [5, 9.4, 13.8, 18]) for (let i = 0; i + 1 < at.length; i++) B.beam([at[i]![0], at[i]![1] + h, at[i]![2]], [at[i + 1]![0], at[i + 1]![1] + h, at[i + 1]![2]], 0.05, 0.05, '#7d868e', steel)
}
const SCREENS: Record<HillSite['design']['screenPost'], ScreenBuilder> = { tube: tubeScreen, lean: leanScreen, pylon: pylonScreen, sail: sails }
/** Tall screens that keep the side wind off the in-run and the knoll. */
function screens(site: HillSite) {
  const { hill, design } = site; if (design.screens === 'none') return
  const sides = design.screens === 'both' ? SIDES : ([site.side] as const)
  for (const s of sides) {
    const span = design.screenSpan, behind = !!span && s === site.side, [from, to] = span ? span[behind ? 'judges' : 'other'] : [-46, hill.xK * 0.52]
    const line: V3[] = []; for (let u = from; u <= to; u += span ? 11 : 7) { const x = s * Math.max(u < 0 ? 6.4 : landHalf(site.p, u) + (behind ? design.judgesAt[1] + 11 : 5.6), s === -site.side && Math.abs(u - 6) < 15 ? 15.5 : 0); if (site.blocked(x, u, 2)) continue; line.push([x, Math.max(site.ground(x, u), u < 0 ? hill.inrun(-u).y - 3.4 : hill.landY(u) - 1), u]) }
    SCREENS[design.screenPost](site, line, s)
  }
}
/** Benches on the hillside next to the landing slope, everybody looks down to the out-run. */
function benches(site: HillSite, s: 1 | -1) {
  const { B, hill, p } = site, from = hill.xK * 0.7, to = hill.xU - 10, w = site.main ? 24 : 14, near = landHalf(p, from) + 9, mid = s * (near + w / 2); if ([from, to].some((u) => [2, w - 2].some((d) => site.blocked(s * (near + d), u, 2)))) return
  const n = Math.round((to - from) / 1.5), top = Math.max(...[0.1, 0.5, 0.9].map((f) => site.ground(s * (near + w * f), from))) + 0.4, low = Math.max(...[0.1, 0.5, 0.9].map((f) => site.ground(s * (near + w * f), to))) + 0.5, y = (i: number) => Math.max(lerp(top, low, i / n), ...[0.1, 0.5, 0.9].map((f) => site.ground(s * (near + w * f), from + i * 1.5) + 0.25))
  for (let i = 0; i <= n; i++) {
    const u = from + i * 1.5, h = y(i), under = Math.min(...[0, 1].map((f) => site.ground(s * (near + w * f), u))) - 0.6; B.box([mid, (h + under) / 2, u], [w, h - under, 1.5], '#a7adb1', { rough: 0.9, kind: 2 }); B.box([mid, h + 0.42, u - 0.35], [w - 1.6, 0.07, 0.34], '#7d868e', { rough: 0.6, glow: CLEARED })
    for (let q = 0; q < (w - 2) / 0.72; q++) site.seats.push({ p: [mid - w / 2 + 1.2 + q * 0.72, h + 0.02, u], yaw: -s * 0.5, s: 1 })
  }
  for (const e of [0, 1]) { const line = [0, 0.25, 0.5, 0.75, 1].map((f): V3 => [s * (near + w * e), y(Math.round(f * n)) + 0.1, from + Math.round(f * n) * 1.5]); railing(B, line, 1.05); for (let i = 0; i < 4; i++) B.beam([line[i]![0], line[i]![1] - 0.3, line[i]![2]], [line[i + 1]![0], line[i + 1]![1] - 0.3, line[i + 1]![2]], 0.35, 0.8, '#4a5259', { rough: 0.7 }) }
}
/** Sponsor boards along the lower slope and round the out-run. */
export function slopeBoards(site: HillSite): BufferGeometry[] {
  const { hill, p } = site, out: BufferGeometry[] = []
  for (const s of SIDES) { const low: V3[] = []; for (let u = hill.xL + 4; u <= (p.tail ?? hill.xEnd - 14); u += 4) low.push(edge(site, u, s, 0.45)); out.push(bannerBand(low, 0.95, 5.1, s > 0 ? 0 : 3)) }
  if (p.tail !== undefined) return out
  const w = landHalf(p, hill.xEnd - 14) + 0.45, arc = Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16) * Math.PI; return [Math.cos(a) * w, hill.landY(hill.xEnd - 4), hill.xEnd - 14 + Math.sin(a) * 14.6] })
  return [...out, bannerBand(arc, 1.05, 5.1, 5)]
}
export function buildSlope(site: HillSite) {
  const { hill, side } = site; guards(site); workers(site); lights(site); field(site); screens(site)
  const { benches: where } = site.design; if (where === 'both' || where === 'tower') benches(site, side); if (where === 'both' || where === 'other') benches(site, -side as 1 | -1)
  const high = edge(site, hill.xK * 0.3, -side, 7), low = edge(site, hill.xL + 10, -side, 6); cameraTower(site, high[0], high[2], high[1] + 3); cameraTower(site, low[0], low[2], low[1] + 3.5)
}
