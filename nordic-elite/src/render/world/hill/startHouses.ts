import { lerp } from '../../../sim/math.ts'
import type { V3 } from '../Builder.ts'
import { loft } from './inrun.ts'
import { flatRoof, glazing, room, terrace, wall, zigzag } from './rooms.ts'
import { DECK_HALF, SIDES, station, inrunTop, type HillSite, type Sign } from './site.ts'
import type { Top } from './tower.ts'

const steel = { metal: 0.45, rough: 0.5 }, grate = '#a4acb3'
/** Tall panels on both sides of the gates that keep the wind off, on slim posts. */
export function windWalls(site: HillSite, len: number, high: number) {
  const { B, design: { clad } } = site, q0 = inrunTop(site) - 1
  for (const s of SIDES) for (let i = 0; i < len / 2; i++) {
    const a = station(site, q0 - i * 2), b = station(site, q0 - i * 2 - 2), x = s * (DECK_HALF + 0.35), h = high * (1 - 0.35 * (i / (len / 2)))
    B.mesh([x, a.y - 1.3, a.z, x, b.y - 1.3, b.z, x, b.y + h, b.z, x, a.y - 1.3, a.z, x, b.y + h, b.z, x, a.y + h, a.z], clad.wall, { rough: 0.55, kind: clad.kind }); B.beam([x + s * 0.12, a.y - 1.4, a.z], [x + s * 0.12, a.y + h + 0.15, a.z], 0.16, 0.16, clad.frame, steel); B.beam([x, a.y + h, a.z], [x, b.y + h, b.z], 0.14, 0.1, clad.frame, steel)
  }
}
/** Four concrete blades with cross beams where the slope falls away under the platform. */
function legs({ B, ground, design: { pierColor } }: HillSite, t: Top, z: number) {
  B.box([0, t.y - 0.35, z], [15.4, 0.6, 10.4], pierColor, { rough: 0.88, kind: 2 }); const paint = { rough: 0.88, kind: 2 }
  for (const s of SIDES) { for (const f of [-3.8, 3.8]) { const g = ground(s * 5.8, z + f) - 1; B.box([s * 5.8, (g + t.y) / 2 - 0.3, z + f], [0.8, t.y - g, 1.7], pierColor, paint) } B.box([s * 5.8, t.y - 1.1, z], [0.6, 1, 8], pierColor, paint) }
  for (const f of [-3.8, 3.8]) for (let y = t.y - 1.1; y > ground(0, z + f) + 1.5; y -= 6.5) B.box([0, y, z + f], [11.2, 0.9, 0.8], pierColor, paint)
}
/** Slab across x with the outline (z, y) of a convex polygon and coloured edges. */
function plate(site: HillSite, x: number, outline: [z: number, y: number][]) {
  const { B, design: { clad } } = site, paint = { rough: 0.55, kind: clad.kind }
  for (const d of [-0.18, 0.18]) { const pts: number[] = []; for (let i = 1; i + 1 < outline.length; i++) for (const [z, y] of [outline[0]!, outline[i]!, outline[i + 1]!]) pts.push(x + d, y, z); B.mesh(pts, clad.wall, paint) }
  outline.forEach(([z, y], i) => { const [z1, y1] = outline[(i + 1) % outline.length]!; B.beam([x, y, z], [x, y1, z1], 0.42, 0.16, clad.frame, { rough: 0.45 }) })
}
/** The side walls of the in-run rise towards the start and fold into a tall head with a dark glass front and lamps on its edge. */
export function hood(site: HillSite, t: Top): Sign {
  const { B, design: { clad } } = site, z = t.z - 1, back = z - 7.4, top = t.y + 9.6, X = 4.7, n = 9
  for (const s of SIDES) {
    plate(site, s * X, [[back, t.foot - 1.5], [z + 0.6, t.foot - 1.5], [z + 2.2, t.y - 1], [z + 3.6, t.y + 2.6], [z + 0.4, top], [back, top]])
    for (let i = 0; i < n; i++) { const a = station(site, inrunTop(site) - 2 - i * 3.4), b = station(site, inrunTop(site) - 2 - (i + 1) * 3.4), wide = (k: number) => lerp(X, DECK_HALF + 0.25, (k / n) ** 0.7) * s, high = (k: number) => lerp(3.4, 1.15, k / n), p = wide(i), r = wide(i + 1); B.mesh([p, a.y - 1.8, a.z, r, b.y - 1.8, b.z, r, b.y + high(i + 1), b.z, p, a.y - 1.8, a.z, r, b.y + high(i + 1), b.z, p, a.y + high(i), a.z], '#f1f3f5', { rough: 0.45, kind: 6 }); B.beam([p, a.y + high(i), a.z], [r, b.y + high(i + 1), b.z], 0.3, 0.14, clad.frame, { rough: 0.45 }) }
  }
  wall(B, [X, t.foot - 1.5, back], [-X, t.foot - 1.5, back], top - t.foot + 1.5, clad); B.box([0, top + 0.1, (back + z + 0.4) / 2], [X * 2 + 0.5, 0.4, z - back + 0.8], clad.roof, { rough: 0.5 }); B.box([0, t.y - 0.1, z - 2.6], [X * 2, 0.3, 10], grate, steel)
  B.box([0, t.y + 3.9, z - 0.2], [X * 2, 0.5, 6], clad.frame, { rough: 0.5 }); glazing(B, [-X, t.y + 4.2, z + 1.5], [X, t.y + 4.2, z + 1.5], 3.2, '#59636c'); glazing(B, [-X, t.y + 7.3, z + 0.6], [X, t.y + 7.3, z + 0.6], 2.1, '#59636c'); wall(B, [X, t.y, z - 5], [-X, t.y, z - 5], 3.8, { wall: '#39424a', kind: 5 })
  for (const x of [-3.2, -1.1, 1.1, 3.2]) { B.box([x, top + 0.75, z + 0.7], [1.2, 0.8, 0.3], '#39424a', { rot: [0.35, 0, 0], ...steel }); B.box([x, top + 0.75, z + 0.88], [1.05, 0.66, 0.08], '#fff3dc', { rot: [0.35, 0, 0], glow: 1, rough: 0.4 }) }
  for (let y = t.foot + 4; y < t.y - 4; y += 4.5) B.box([0, y, back - 0.14], [2.4, 2.4, 0.1], '#1a2835', { rough: 0.1, metal: 0.62, glow: 0.14 })
  zigzag(B, { x: 0, z: back - 2.2, foot: t.foot, top: t.y }, 3); return { p: [0, t.y + 3.92, z + 2.84], w: 4.2, yaw: 0 }
}
/** Dark flat-roofed house that spans the in-run and stands directly on the slope. */
export function portal(site: HillSite, t: Top): Sign {
  const { B, design: { clad, pierColor } } = site, z = t.z - 1.5, foot = Math.min(t.foot, t.y - 2)
  if (t.y - foot < 7) B.box([0, (foot + t.y) / 2 - 0.2, z - 1.6], [15.4, t.y - foot + 0.2, 10.4], pierColor, { rough: 0.88, kind: 2 }); else legs(site, t, z - 1.6)
  for (const s of SIDES) { room(B, { x: s * 5.6, y: t.y + 0.05, z: z - 1.6, w: 4, d: 9.4, h: 3.1, glazed: 'front' }, clad); wall(B, [s * 7.7, t.y - 0.4, z + 3.4], [s * 7.7, t.y - 0.4, z - 6.6], 5.6, clad); B.beam([s * 3.4, t.y - 0.5, z + 5.6], [s * 3.4, t.y + 5, z + 5.6], 0.34, 0.34, clad.frame, steel) }
  wall(B, [3.6, t.y + 0.05, z - 6], [-3.6, t.y + 0.05, z - 6], 4.8, clad); B.box([0, t.y + 5.2, z - 0.4], [16.4, 0.55, 13], clad.roof, { rough: 0.5, kind: 6 }); B.box([0, t.y + 4.85, z - 0.4], [15.2, 0.12, 12], '#cfd6db', { rough: 0.6 })
  for (const x of [-4.8, 0, 4.8]) B.box([x, t.y + 4.76, z + 2.6], [2.6, 0.06, 0.18], '#fff3dc', { glow: 1, rough: 0.4 }); windWalls(site, 10, 1.9); zigzag(B, { x: 10.2, z: z - 2, foot: site.ground(10.2, z) + 0.2, top: t.y }, 2.6)
  return { p: [0, t.y + 5.22, z + 6.13], w: 4.3, yaw: 0 }
}
/** High concrete shaft beside the in-run with glazed floors on top and the name of the place down its front. */
export function shaft(site: HillSite, t: Top): Sign {
  const { B, design: { clad, pierColor }, side } = site, x = side * 7.2, z = t.z + 1, foot = Math.min(...[-2, 2].flatMap((a) => [-3, 3].map((b) => site.ground(x + a, z + b)))) - 1, top = t.y + 10.5, ring = (y: number, w: number, d: number): V3[] => [[x - w, y, z - d], [x + w, y, z - d], [x + w, y, z + d], [x - w, y, z + d]]
  loft(B, [ring(foot, 2.9, 3.5), ring(top, 2.9, 3.5)], pierColor); B.box([x + side * 2.95, (foot + top) / 2, z - 1], [0.3, top - foot - 3, 2.2], '#1a2835', { rough: 0.1, metal: 0.62, glow: 0.14 }); B.box([x, (foot + top) / 2 - 1, z + 3.56], [4.4, top - foot - 3, 0.14], '#eceff1', { rough: 0.5, kind: 6 })
  for (const [i, w, d] of [[0, 8.6, 8.4], [1, 9.6, 9.2], [2, 8.6, 8.4]] as const) { const y = t.y + 2 + i * 3.55; room(B, { x: x + side * 0.4, y, z, w, d, h: 3.05, glazed: 'round' }, clad); B.box([x + side * 0.4, y - 0.05, z + 0.6], [w + 1.7, 0.16, d + 1.7], clad.frame, { rough: 0.5 }) }
  flatRoof(B, { x: x + side * 0.4, y: top + 2.2, z, w: 10, d: 9.6 }, clad.roof, site.accent); B.box([x, top + 5, z - 2], [2.6, 6, 2.6], '#e6e2d4', { rough: 0.8, kind: 2 })
  B.box([0, t.y - 0.1, t.z - 3], [9.6, 0.3, 8], grate, steel); for (const s of SIDES) for (const f of [-6.4, 0.4]) B.beam([s * 3.6, site.ground(s * 3.6, t.z + f) - 0.6, t.z + f], [s * 3.6, t.y - 0.2, t.z + f], 0.5, 0.5, '#8d969f', steel)
  B.box([side * 3.9, t.y + 2, t.z - 1.5], [2.4, 0.3, 4], clad.frame, { rough: 0.5 }); room(B, { x: -side * 5, y: t.y + 0.05, z: t.z - 2.6, w: 3, d: 5, h: 2.8, glazed: 'round' }, clad); flatRoof(B, { x: -side * 5, y: t.y + 2.9, z: t.z - 2.6, w: 3.8, d: 5.8 }, clad.roof, site.accent); windWalls(site, 14, 2.7)
  return { p: [x, (foot + top) / 2 + 1, z + 3.66], w: Math.min(20, (top - foot) * 0.72), yaw: 0, upright: true }
}
/** Steel in-run end without a cabin: a clad wall on one side, open gratings with stairs on the other. */
export function flank(site: HillSite, t: Top): Sign {
  const { B, design: { clad, pierColor }, side } = site, z = t.z - 1, H = t.y - t.foot, x = side * 3.7, foot = (a: number, b: number) => site.ground(a, b) - 0.8
  const pts: number[] = [], q = (y: number, zz: number): V3 => [x, y, zz], n = 7; for (let i = 0; i < n; i++) { const a = station(site, inrunTop(site) - i * 3), b = station(site, inrunTop(site) - (i + 1) * 3), hi = (k: number) => lerp(3.4, 0.4, k / n); pts.push(...q(foot(x, a.z), a.z), ...q(foot(x, b.z), b.z), ...q(b.y + hi(i + 1), b.z), ...q(foot(x, a.z), a.z), ...q(b.y + hi(i + 1), b.z), ...q(a.y + hi(i), a.z)) }
  B.mesh(pts, clad.wall, { rough: 0.6, kind: clad.kind }); wall(B, [x, t.foot - 1, t.z - 6.6], [x, t.foot - 1, t.z], H + 4.4, clad); wall(B, [side * 3.7, t.y - 0.4, t.z - 6.6], [-side * 3.4, t.y - 0.4, t.z - 6.6], 3.8, clad)
  B.box([0, t.y - 0.1, z - 2.2], [8, 0.3, 7], grate, steel); terrace(B, { x: -side * 6.1, y: t.y + 0.05, z: z - 2, w: 4.6, d: 7 }); room(B, { x: -side * 6, y: t.y - 3.6, z: z - 3, w: 4, d: 4.6, h: 2.6, glazed: 'front' }, { ...clad, wall: pierColor })
  for (const a of [-side * 3.8, -side * 8]) for (const b of [-6, 1.2]) { const g = foot(a, z + b); B.beam([a, g, z + b], [a, t.y - 0.1, z + b], 0.36, 0.36, pierColor, steel); B.beam([a, g + 0.6, z + b], [a, t.y - 0.6, z + (b > 0 ? -6 : 1.2)], 0.14, 0.14, pierColor, steel) }
  for (let y = t.foot + 5; y < t.y - 3; y += 5) { B.beam([-side * 3.8, y, z + 1.2], [-side * 8, y, z + 1.2], 0.2, 0.2, pierColor, steel); B.beam([-side * 8, y, z - 6], [-side * 8, y, z + 1.2], 0.2, 0.2, pierColor, steel) }
  zigzag(B, { x: -side * 11, z: z - 2.4, foot: foot(-side * 11, z) + 1, top: t.y }, 2.6); glazing(B, [-side * 3.9, t.y + 0.05, z - 5.4], [-side * 8.2, t.y + 0.05, z - 5.4], 2.4, clad.frame); windWalls(site, 16, 2.4)
  return { p: [0, t.y + 3.45, t.z - 6.4], w: 6.4, yaw: 0 }
}
