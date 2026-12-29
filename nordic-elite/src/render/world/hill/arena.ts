import type { BufferGeometry } from 'three'
import { lerp } from '../../../sim/math.ts'
import { CLEARED, type V3 } from '../Builder.ts'
import { landHalf } from '../geo.ts'
import { bannerBand } from '../signs.ts'
import { railing } from '../stands.ts'
import { flatRoof, glazing, room, terrace, wall } from './rooms.ts'
import { SIDES, edge, type HillSite } from './site.ts'
import { SCREEN } from './veil.ts'

const steel = { metal: 0.45, rough: 0.5 }, TREAD = 0.86, BLOCK = 14.6, AISLE = 1.3, SEAT = 0.56
/** One long stand beside the out-run: from zA to zB, first row at w0, `rise` per row. */
interface Stand { s: 1 | -1; zA: number; zB: number; w0: number; y0: number; rows: number; rise: number }
const rowAt = (g: Stand, i: number): [number, number] => [g.w0 + i * TREAD, g.y0 + i * g.rise]

/** Nothing is built closer than this to the middle of a race loop. */
const OPEN = 9
const offLoop = (site: HillSite, x: number, z: number, half = 0) => site.loop(x, z) > OPEN + half
/** Longest part of a..b on which `free` holds, empty when there is none. */
export function longestFree(a: number, b: number, free: (z: number) => boolean): [number, number] {
  let best: [number, number] = [a, a], from = a
  for (let z = a; z <= b + 1e-6; z += 1) { if (!free(z)) from = z + 1; else if (z - from > best[1] - best[0]) best = [from, z] }
  return best
}
/** The stand gets steeper where the hillside behind it rises, and ends where a race loop passes. */
export function plan(site: HillSite, s: 1 | -1): Stand {
  const { hill, p, main } = site, rows = main ? 18 : 6, w0 = landHalf(p, hill.xU + 32) + 5, y0 = hill.yEnd + 0.9, back = w0 + rows * TREAD
  const across = [w0 - 1, (w0 + back) / 2, back, back + 5], [zA, zB] = longestFree(hill.xU - 8, hill.xEnd - 6, (z) => across.every((w) => offLoop(site, s * w, z)))
  const slope = Math.max(...[0.1, 0.35, 0.6, 0.85].map((f) => site.ground(s * back, lerp(zA, zB, f)))); return { s, zA, zB, w0, y0, rows, rise: Math.max(0.42, Math.min(0.66, (slope + 0.6 - y0) / rows)) }
}
/** Steps, rows of seats in two colours, aisles, front wall and spectators. */
function tiers(site: HillSite, g: Stand) {
  const { B, design } = site, len = g.zB - g.zA, zm = (g.zA + g.zB) / 2, stone = design.stands === 'bowl', blocks = Math.ceil(len / BLOCK)
  B.box([g.s * (g.w0 - 0.75), g.y0 - 0.55, zm], [0.3, 1.9, len], '#b9bdc0', { rough: 0.88, kind: 2 }); railing(B, Array.from({ length: 9 }, (_, i): V3 => [g.s * (g.w0 - 0.75), g.y0 + 0.4, g.zA + (len * i) / 8]), 0.75)
  for (let i = 0; i < g.rows; i++) {
    const [w, y] = rowAt(g, i); B.box([g.s * w, y - (g.rise + 0.9) / 2, zm], [TREAD, g.rise + 0.9, len], stone ? (i % 2 ? '#b3b6b8' : '#bcbfc1') : '#8f979e', stone ? { rough: 0.9, kind: 2 } : { ...steel, glow: CLEARED })
    for (let k = 0; k < blocks; k++) { const a = g.zA + k * BLOCK + AISLE, b = Math.min(g.zB, g.zA + (k + 1) * BLOCK); if (b - a > 1) B.box([g.s * (w + 0.3), y + 0.26, (a + b) / 2], [0.08, 0.42, b - a - 0.1], (k + (i >> 2)) % 3 ? '#3d5878' : site.accent, { rough: 0.5, glow: CLEARED }) }
    for (let q = 0; q < len / SEAT; q++) { const z = g.zA + 0.4 + q * SEAT; if ((z - g.zA) % BLOCK > AISLE) site.seats.push({ p: [g.s * w, y + 0.02, z], yaw: (-g.s * Math.PI) / 2, s: 1 }) }
  }
  const [wT, yT] = rowAt(g, g.rows); for (let k = 0; k < blocks; k++) { const z = g.zA + 0.65 + k * BLOCK; B.beam([g.s * g.w0, g.y0 + 0.05, z], [g.s * wT, yT, z], 1.15, 0.08, '#ccd1d5', { rough: 0.85, glow: CLEARED }); if (k) railing(B, [[g.s * (g.w0 + 1), g.y0 + 0.6, z - 0.6], [g.s * ((g.w0 + wT) / 2), (g.y0 + yT) / 2 + 0.2, z - 0.6], [g.s * wT, yT + 0.1, z - 0.6]], 0.8) }
}
/** Rear of an open steel stand: frames, bracing and a printed screen. */
function scaffold(site: HillSite, g: Stand) {
  const { B, veil } = site, [wT, yT] = rowAt(g, g.rows), n = Math.round((g.zB - g.zA) / 6), line: V3[] = []
  for (let q = 0; q <= n; q++) {
    const z = lerp(g.zA, g.zB, q / n), f = site.ground(g.s * wT, z), x = g.s * (wT - 0.35); line.push([x + g.s * 0.12, Math.min(f, yT - 0.4), z]); if (yT - f < 1) continue
    for (const k of [0, 0.4, 0.75]) { const [w, y] = rowAt(g, g.rows * (1 - k)), b = site.ground(g.s * w, z); if (y - b > 1.2) B.beam([g.s * (w - 0.35), b - 0.6, z], [g.s * (w - 0.35), y - 0.5, z], 0.13, 0.13, '#7b848c', steel) }
    B.beam([x, f, z], [g.s * lerp(wT, g.w0, 0.6), lerp(yT, g.y0, 0.6) - 0.5, z], 0.09, 0.09, '#7b848c', steel); if (q < n) B.beam([x, f, z], [x, yT - 0.4, lerp(g.zA, g.zB, (q + 1) / n)], 0.07, 0.07, '#7b848c', steel)
  }
  for (let i = 0; i < line.length - 1; i++) { const h = yT + 0.9 - Math.max(line[i]![1], line[i + 1]![1]); if (h > 1.4) veil.band([line[i]!, line[i + 1]!], 0.3, h, { kind: SCREEN, color: '#24405f' }) }
  railing(B, Array.from({ length: 11 }, (_, i): V3 => [g.s * (wT - 0.2), yT, lerp(g.zA, g.zB, i / 10)]), 1.1)
}
/** Snow bank from the gallery down to the ground, the way a bowl is dug into a hillside. */
function bank(site: HillSite, g: Stand, x0: number, y0: number) {
  const pts: number[] = [], top = (z: number): V3 => [g.s * x0, y0 - 0.35, z], n = 14, z = (i: number) => lerp(g.zA, g.zB, i / n)
  const foot = (z0: number, out: number, along: number): V3 => { let d = 1; const at = (): [number, number] => [g.s * (x0 + d * out), z0 + d * along]; while (d < 60 && y0 - 0.4 - d * 0.6 > site.ground(...at())) d += 1; const [x, zz] = at(); return [x, Math.min(y0 - 0.5, site.ground(x, zz) - 0.3), zz] }
  const tri = (a: V3, b: V3, c: V3) => { for (const q of g.s > 0 ? [c, b, a] : [a, b, c]) pts.push(...q) }
  for (let i = 0; i < n; i++) { const a = foot(z(i), 1, 0), b = foot(z(i + 1), 1, 0); tri(top(z(i)), a, b); tri(top(z(i)), b, top(z(i + 1))) }
  for (const [z0, end] of [[g.zA, -1], [g.zB, 1]] as const) for (let k = 0; k < 4; k++) { const ray = (q: number) => foot(z0, Math.cos((q / 4) * 1.75), end * Math.sin((q / 4) * 1.75)); if (end > 0) tri(top(z0), ray(k), ray(k + 1)); else tri(top(z0), ray(k + 1), ray(k)) }
  site.B.mesh(pts, '#e6ebef', { rough: 0.95 })
}
/** Solid rear with a gallery, used by the concrete bowl. */
function promenade(site: HillSite, g: Stand) {
  const { B } = site, [wT, yT] = rowAt(g, g.rows), len = g.zB - g.zA, zm = (g.zA + g.zB) / 2, low = Math.min(...[0, 0.5, 1].map((f) => site.ground(g.s * (wT + 4), lerp(g.zA, g.zB, f)))) - 1
  B.box([g.s * (wT + 1.6), yT - 0.3, zm], [4, 0.6, len], '#bcbfc1', { rough: 0.9, kind: 2 }); B.box([g.s * (wT + 3.5), (yT + low) / 2 - 0.3, zm], [0.4, yT - low, len], '#b3b6b8', { rough: 0.9, kind: 2 }); railing(B, Array.from({ length: 11 }, (_, i): V3 => [g.s * (wT + 3.4), yT, lerp(g.zA, g.zB, i / 10)]), 1.1)
  bank(site, g, wT + 3.7, yT); for (const f of [0.18, 0.5, 0.82]) { const z = lerp(g.zA, g.zB, f); B.within([g.s * (wT + 2.2), yT, z], (-g.s * Math.PI) / 2, () => { room(B, { x: 0, y: 0.16, z: 0, w: 7, d: 2.3, h: 2.5, glazed: 'front' }, site.design.judgesClad); flatRoof(B, { x: 0, y: 2.85, z: 0.2, w: 7.8, d: 3.4 }, site.design.judgesClad.roof, site.accent) }) }
}
/** Clad rear, boxes with glass fronts and a roof on steel arms. */
function covered(site: HillSite, g: Stand) {
  const { B, design } = site, [wT, yT] = rowAt(g, g.rows), len = g.zB - g.zA, zm = (g.zA + g.zB) / 2, low = Math.min(...[0, 0.5, 1].map((f) => site.ground(g.s * (wT + 3), lerp(g.zA, g.zB, f)))) - 1, n = Math.round(len / 9), x = (d: number) => g.s * d
  B.box([x(wT + 3.4), (yT + 3.6 + low) / 2, zm], [0.35, yT + 3.6 - low, len], '#59656f', { rough: 0.55, metal: 0.35, kind: 4 }); B.box([x(wT + 1.5), yT - 0.2, zm], [4, 0.4, len], '#b3b6b8', { rough: 0.9, kind: 2 })
  glazing(B, [x(wT + 0.6), yT, g.s > 0 ? g.zB : g.zA], [x(wT + 0.6), yT, g.s > 0 ? g.zA : g.zB], 3, design.judgesClad.frame)
  const over = 13.5, front = (k: number): V3 => [x(wT - over + 3), yT + 7.6, k], rear = (k: number): V3 => [x(wT + 3.6), yT + 4.6, k]
  for (let i = 0; i <= n; i++) { const z = lerp(g.zA, g.zB, i / n); B.beam([x(wT + 3.4), low, z], rear(z), 0.36, 0.5, '#d3d8dc', steel); B.beam(rear(z), front(z), 0.24, 0.62, '#d3d8dc', steel); B.beam([x(wT + 3.4), yT + 1.2, z], [x(wT - 3.2), yT + 6.1, z], 0.2, 0.2, '#d3d8dc', steel) }
  B.mesh([...rear(g.zA), ...front(g.zA), ...front(g.zB), ...rear(g.zA), ...front(g.zB), ...rear(g.zB)].map((v, i) => (i % 3 === 1 ? v + 0.36 : v)), '#dfe3e6', { rough: 0.5, metal: 0.2, kind: 4 })
  B.beam([front(g.zA)[0], front(g.zA)[1] + 0.2, g.zA], [front(g.zB)[0], front(g.zB)[1] + 0.2, g.zB], 0.16, 0.7, site.accent, { rough: 0.4 }); for (let i = 0; i < n; i++) { const z = lerp(g.zA, g.zB, (i + 0.5) / n); B.box([x(wT - 4), yT + 6.0, z], [0.3, 0.08, 3.4], '#fff3dc', { glow: 1, rough: 0.4 }) }
  for (const z of [g.zA, g.zB]) wall(B, [x(wT + 0.6), yT, z], [x(wT + 3.4), yT, z], 3.4, { wall: '#59656f', kind: 4 })
}
const REAR = { steel: scaffold, bowl: promenade, roof: covered }
function flagsOver(site: HillSite, g: Stand) {
  const [wT, yT] = rowAt(g, g.rows), { B } = site; for (let q = 0; q < 6; q++) { const z = lerp(g.zA + 5, g.zB - 5, q / 5), x = g.s * (wT + 3.9), g0 = site.ground(x, z); B.beam([x, Math.min(g0, yT) - 0.5, z], [x, yT + 11, z], 0.1, 0.1, '#e6eaed', { ...steel, round: 8, taper: 0.6 }); site.flags.push({ p: [x, yT + 11, z], h: 3 }) }
}
/** Two storeys for athletes and press behind the out-run, with a terrace and team tents. */
function village(site: HillSite): BufferGeometry[] {
  const { B, hill, design: { judgesClad: c }, accent, p } = site, z = hill.xEnd + 13, y = Math.max(hill.yEnd - 0.4, ...[-12, 0, 12].map((x) => site.ground(x, z))) + 0.7, low = Math.min(...[-14, 0, 14].flatMap((x) => [-5, 5].map((d) => site.ground(x, z + d)))) - 1
  if (y - low > 9 || [-15, -7, 0, 7, 15].some((x) => !offLoop(site, x, z, 5))) return []
  B.box([0, (y + low) / 2 - 0.2, z], [31, y - low, 9.4], '#b0b4b7', { rough: 0.9, kind: 2 })
  B.within([0, y, z], Math.PI, () => { room(B, { x: 0, y: 0, z: 0, w: 29, d: 7.6, h: 3, glazed: 'wrap' }, c); room(B, { x: -4.5, y: 3.45, z: -0.4, w: 20, d: 6.8, h: 3, glazed: 'round' }, c); for (const x of [-10, -3.5, 3, 9.5]) glazing(B, [x + 1.6, 0.5, -3.95], [x - 1.6, 0.5, -3.95], 2); flatRoof(B, { x: -4.5, y: 6.65, z: 0, w: 21.4, d: 8.6 }, c.roof, accent); terrace(B, { x: 10, y: 3.4, z: 0, w: 8.6, d: 7.6 }) })
  const x0 = -site.side * (landHalf(p, hill.xEnd - 14) + 7); for (let i = 0; i < 4; i++) if (offLoop(site, x0, hill.xEnd - 2 + i * 5.4, 2)) tent(site, x0, hill.xEnd - 2 + i * 5.4, i)
  return [bannerBand([[-14, y + 2.95, z - 4.6], [14, y + 2.95, z - 4.6]].reverse() as V3[], 0.6, 5.1, 4)]
}
/** White team tent with a pointed roof. */
function tent({ B, accent, ground }: HillSite, x: number, z: number, i: number) {
  const y = ground(x, z), a = 2.4, top: V3 = [x, y + 5.2, z], ring: V3[] = [[x - a, y + 2.6, z - a], [x + a, y + 2.6, z - a], [x + a, y + 2.6, z + a], [x - a, y + 2.6, z + a]], pts: number[] = []
  for (let k = 0; k < 4; k++) { const p = ring[k]!, q = ring[(k + 1) % 4]!, m: V3 = [(p[0] + q[0]) / 2 * 0.55 + x * 0.45, y + 3.5, (p[2] + q[2]) / 2 * 0.55 + z * 0.45]; pts.push(...p, ...m, ...q, ...p, ...top, ...m, ...m, ...top, ...q); B.beam([p[0], y - 0.4, p[2]], p, 0.09, 0.09, '#dfe4e8', steel) }
  B.mesh(pts, '#eef1f4', { rough: 0.6 }); B.box([x, y + 1.25, z + a], [a * 2, 2.7, 0.05], i % 2 ? '#eef1f4' : accent, { rough: 0.6 }); B.box([x, y + 1.25, z - a], [a * 2, 2.7, 0.05], '#e6eaee', { rough: 0.6 })
}
/** Place of the leader with a printed wall, a chair and lights, and the gate through which everybody leaves the out-run. */
function leader(site: HillSite): BufferGeometry[] {
  const { B, hill } = site, s = site.side, e = edge(site, hill.xEnd - 24, s, 2.2), y = hill.landY(hill.xEnd - 24) + 0.2, x = e[0]
  B.box([x + s * 0.9, y + 0.05, e[2]], [2.4, 0.3, 6.4], '#98a0a7', { ...steel, glow: CLEARED }); B.box([x + s * 2.0, y + 1.6, e[2]], [0.12, 3, 6.4], '#22272d', { rough: 0.6 })
  for (const d of [-2.9, 2.9]) { B.beam([x + s * 1.95, y, e[2] + d], [x + s * 1.95, y + 3.6, e[2] + d], 0.12, 0.12, '#8a939b', steel); B.box([x + s * 1.6, y + 3.5, e[2] + d], [0.4, 0.3, 0.3], '#fff6e6', { glow: 1, rough: 0.3 }) }
  const back: V3[] = [[x + s * 1.9, y + 0.3, e[2] - 3.1], [x + s * 1.9, y + 0.3, e[2] + 3.1]]; if (s < 0) back.reverse(); return [bannerBand(back, 0.95, 3.1, 2), bannerBand(back.map(([a, b, d]): V3 => [a, b + 1.05, d]), 0.95, 3.1, 6), bannerBand(back.map(([a, b, d]): V3 => [a, b + 2.1, d]), 0.8, 3.1, 3)]
}
/** Stands, athletes' buildings and everything round the out-run. Returns the printed boards. */
export function buildArena(site: HillSite): BufferGeometry[] {
  if (site.p.tail !== undefined) return []
  for (const s of SIDES) { const g = plan(site, s); if (g.zB - g.zA < 2 * BLOCK || site.blocked(s * (g.w0 + 4), (g.zA + g.zB) / 2, 3)) continue; tiers(site, g); REAR[site.main ? site.design.stands : 'steel'](site, g); if (site.main) flagsOver(site, g) }
  return site.main ? [...village(site), ...leader(site)] : leader(site)
}
