import { lerp } from '../../../sim/math.ts'
import type { V3 } from '../Builder.ts'
import type { TowerKind } from './designs.ts'
import { loft } from './inrun.ts'
import { flatRoof, gableRoof, glazing, room, terrace, wall, wingRoof, zigzag } from './rooms.ts'
import { crown, fork, open, tray } from './startFrames.ts'
import { bridge } from './kulm.ts'
import { flank, hood, portal, shaft } from './startHouses.ts'
import { SIDES, inrunTop, station, type HillSite, type Sign } from './site.ts'

/** Where the in-run ends: height and place of the platform, ground below it. */
export interface Top { y: number; z: number; foot: number }
const steel = { metal: 0.45, rough: 0.5 }

const rect = (y: number, z: number, w: number, d: number): V3[] => [[-w, y, z - d], [w, y, z - d], [w, y, z + d], [-w, y, z + d]]
const shifted = (ring: V3[], x: number): V3[] => ring.map(([a, b, c]) => [a + x, b, c])
/** Door, lamp and canopy at the foot of a tower, seen from behind. */
function entrance({ B, accent }: HillSite, x: number, y: number, z: number) {
  glazing(B, [x + 1.3, y, z], [x - 1.3, y, z], 2.5); B.box([x, y + 2.75, z - 0.9], [3.6, 0.18, 2], '#e6e9ec', { rough: 0.5 }); B.box([x, y + 3.2, z - 1.8], [2.6, 0.55, 0.12], accent, { rough: 0.4 })
}
/** Two concrete walls that carry a wide house; the in-run comes out between them. */
function slabs(site: HillSite, t: Top): Sign {
  const { B, design: { clad, pierColor } } = site, top = t.y + 4.2
  for (const s of SIDES) loft(B, [shifted(rect(t.foot - 1, t.z - 4.6, 0.55, 5.4), s * 4.3), shifted(rect(lerp(t.foot, top, 0.6), t.z - 3.4, 0.5, 3.6), s * 4.0), shifted(rect(top, t.z - 2.6, 0.45, 4.4), s * 3.9)], pierColor)
  for (let y = t.foot + 6; y < t.y - 5; y += 6.5) B.box([0, y, t.z - 5.4], [8, 0.7, 1.1], pierColor, { rough: 0.86, kind: 2 })
  B.box([0, (t.foot + t.y) / 2, t.z - 7.6], [2.8, t.y - t.foot, 2.6], '#1a2835', { rough: 0.1, metal: 0.6, glow: 0.1 }); for (const s of SIDES) B.box([s * 1.45, (t.foot + t.y) / 2, t.z - 8.95], [0.18, t.y - t.foot, 0.18], clad.frame, steel)
  room(B, { x: 0, y: t.y + 0.05, z: t.z - 4.6, w: 7.2, d: 6.4, h: 3, glazed: 'front' }, clad)
  room(B, { x: 0, y: t.y + 3.5, z: t.z - 3.4, w: 12.4, d: 9.6, h: 3.3, glazed: 'wrap' }, clad); flatRoof(B, { x: 0, y: t.y + 7.0, z: t.z - 3.4, w: 13.6, d: 10.8 }, clad.roof, clad.frame)
  terrace(B, { x: 0, y: t.y + 0.05, z: t.z - 0.6, w: 7, d: 1.6 }); entrance(site, 0, t.foot + 1.1, t.z - 10.1)
  return { p: [0, t.y + 7.95, t.z + 1.7], w: 8.6, yaw: 0 }
}
/** One strong lift core behind a glazed house with a gallery. */
function core(site: HillSite, t: Top): Sign {
  const { B, design: { clad, pierColor } } = site, z = t.z - 6.6, top = t.y + 9.4
  const shaft = (y: number, w: number, d: number): V3[] => [[-w, y, z - d], [w, y, z - d], [w + 0.35, y, z], [w, y, z + d], [-w, y, z + d], [-w - 0.35, y, z]]
  loft(B, [shaft(t.foot - 1, 3.3, 2.7), shaft(t.y, 2.7, 2.3), shaft(top, 2.7, 2.3)], pierColor)
  B.box([0, (t.foot + top) / 2, z - 2.62], [1.5, top - t.foot - 3, 0.5], '#1a2835', { rough: 0.1, metal: 0.6, glow: 0.12 })
  for (const s of SIDES) B.beam([s * 2.4, t.y - 9, z + 1.6], [s * 1.7, t.y - 1.6, t.z + 3.4], 0.7, 0.7, pierColor, { round: 12, rough: 0.86, kind: 2 })
  room(B, { x: 0, y: t.y + 0.05, z: t.z - 2.4, w: 9.4, d: 5.2, h: 3.1, glazed: 'wrap' }, clad); terrace(B, { x: 0, y: t.y + 0.02, z: t.z + 0.9, w: 10.4, d: 1.5 })
  room(B, { x: 0, y: t.y + 3.65, z: t.z - 1.8, w: 11.6, d: 6.6, h: 2.9, glazed: 'wrap' }, clad); flatRoof(B, { x: 0, y: t.y + 6.8, z: t.z - 1.8, w: 13.2, d: 8.4 }, clad.roof, site.accent)
  B.beam([0, top, z], [0, top + 8.5, z], 0.26, 0.26, '#d5dade', { ...steel, round: 8, taper: 0.4 }); site.flags.push({ p: [0, top + 8.4, z], h: 3 }); entrance(site, 0, t.foot + 1.1, z - 3)
  return { p: [0, t.y + 7.75, t.z + 2.45], w: 9.4, yaw: 0 }
}
/** Two free-standing shafts with rooms like bridges between them and a lookout above. */
function cores(site: HillSite, t: Top): Sign {
  const { B, design: { clad, pierColor } } = site, z = t.z - 2.4, top = t.y + 15
  for (const s of SIDES) {
    loft(B, [shifted(rect(t.foot - 1, z, 1.95, 3), s * 5.6), shifted(rect(top, z, 1.75, 2.7), s * 5.5)], pierColor)
    B.box([s * 7.35, (t.foot + top) / 2, z], [0.35, top - t.foot - 4, 2.6], '#1a2835', { rough: 0.1, metal: 0.62, glow: 0.14 }); for (let y = t.foot + 5; y < top - 2; y += 4) B.box([s * 7.45, y, z], [0.4, 0.16, 2.8], clad.frame, steel)
    B.box([s * 5.5, top + 0.7, z], [3.9, 1.4, 5.6], pierColor, { rough: 0.86, kind: 2 })
  }
  for (let y = t.foot + 9; y < t.y - 4; y += 9) B.box([0, y, z], [7.6, 0.9, 1.4], pierColor, { rough: 0.86, kind: 2 })
  room(B, { x: 0, y: t.y + 0.05, z: z - 0.6, w: 7.4, d: 4.4, h: 3.1, glazed: 'front' }, clad); terrace(B, { x: 0, y: t.y + 0.02, z: t.z + 0.6, w: 7.2, d: 1.6 })
  room(B, { x: 0, y: t.y + 4.4, z, w: 7.4, d: 5.6, h: 3.1, glazed: 'round' }, clad); room(B, { x: 0, y: top - 3.6, z, w: 15.8, d: 7.4, h: 3.1, glazed: 'round' }, clad); flatRoof(B, { x: 0, y: top - 0.2, z, w: 16.8, d: 8.6 }, clad.roof, clad.frame)
  entrance(site, 5.6, t.foot + 1.1, z - 3.1); return { p: [0, top + 0.85, z + 4.4], w: 9.6, yaw: 0 }
}
/** Four tapering legs with cross bracing up to the platform. */
export function legFrame(site: HillSite, t: Top): number {
  const { B, design: { pierColor: c } } = site, z = t.z - 3.4, head = t.y - 0.5, H = head - t.foot, leg = (y: number) => lerp(4.4 + H * 0.055, 3.5, (y - t.foot) / H)
  for (const s of SIDES) for (const f of SIDES) { const w = leg(t.foot); B.box([s * w, t.foot + 0.5, z + f * w], [2.4, 1.8, 2.4], '#aeb2b5', { rough: 0.9, kind: 2 }); B.beam([s * w, t.foot + 1, z + f * w], [s * 3.5, head, z + f * 3.5], 0.42, 0.42, c, steel) }
  const n = Math.max(2, Math.round(H / 6.2)); for (let i = 0; i < n; i++) {
    const y0 = lerp(t.foot + 1, head, i / n), y1 = lerp(t.foot + 1, head, (i + 1) / n), a = leg(y0), b = leg(y1)
    for (const s of SIDES) { B.beam([-b, y1, z + s * b], [b, y1, z + s * b], 0.2, 0.2, c, steel); B.beam([s * b, y1, z - b], [s * b, y1, z + b], 0.2, 0.2, c, steel); for (const k of SIDES) { B.beam([-k * a, y0, z + s * a], [k * b, y1, z + s * b], 0.13, 0.13, c, steel); B.beam([s * a, y0, z - k * a], [s * b, y1, z + k * b], 0.13, 0.13, c, steel) } }
  }
  return z
}
/** Steel lattice tower with an open stair and a clad cabin on top. */
function lattice(site: HillSite, t: Top): Sign {
  const { B, design: { clad } } = site, z = legFrame(site, t), head = t.y - 0.5
  zigzag(B, { x: 0, z: z - 1.4, foot: t.foot + 0.8, top: head }, 3.4)
  room(B, { x: 0, y: t.y + 0.05, z: z - 0.4, w: 8.8, d: 7, h: 3.4, glazed: 'wrap' }, clad); terrace(B, { x: 0, y: t.y + 0.02, z: t.z + 0.7, w: 9, d: 2 })
  if (clad.kind === 1) gableRoof(B, { x: 0, y: t.y + 3.6, z: z - 0.4, w: 8.8, d: 7 }, clad.roof, clad); else { room(B, { x: 0, y: t.y + 3.95, z: z - 1.4, w: 6.4, d: 4.6, h: 2.5, glazed: 'front' }, clad); flatRoof(B, { x: 0, y: t.y + 6.6, z: z - 1.2, w: 7.8, d: 6.2 }, clad.roof, clad.frame) }
  return { p: [0, clad.kind === 1 ? t.y + 3.1 : t.y + 4.6, clad.kind === 1 ? z + 3.35 : z + 3.4], w: clad.kind === 1 ? 5.6 : 7.4, yaw: 0 }
}
/** Timber frame with a clad stair shaft for a house high above the ground. */
function stilts(site: HillSite, t: Top, z: number) {
  const { B, design: { skin, clad } } = site, H = t.y - t.foot, n = Math.max(2, Math.round(H / 4.2)), y = (i: number) => lerp(t.foot, t.y - 0.4, i / n), w = (i: number) => lerp(5.6, 4.4, i / n), d = (i: number) => lerp(4.4, 3.4, i / n)
  B.box([0, t.foot - 0.2, z], [13, 1.6, 10.6], '#b0b2b1', { rough: 0.9, kind: 2 }); B.box([0, t.y - 0.25, z], [10.2, 0.5, 8], skin, { rough: 0.85, kind: 1 }); B.box([0, (t.foot + t.y) / 2, z - 0.6], [2.8, H, 2.8], clad.wall, { rough: 0.85, kind: clad.kind })
  for (let i = 0; i < n; i++) for (const s of SIDES) {
    for (const f of SIDES) { B.beam([s * w(i), y(i), z + f * d(i)], [s * w(i + 1), y(i + 1), z + f * d(i + 1)], 0.42, 0.42, skin, { rough: 0.85, kind: 1 }); B.beam([s * w(i), y(i), z + f * d(i)], [-s * w(i + 1), y(i + 1), z + f * d(i + 1)], 0.2, 0.24, skin, { rough: 0.85, kind: 1 }); B.beam([s * w(i), y(i), z + f * d(i)], [s * w(i + 1), y(i + 1), z - f * d(i + 1)], 0.2, 0.24, skin, { rough: 0.85, kind: 1 }) }
    B.beam([s * w(i + 1), y(i + 1), z - d(i + 1)], [s * w(i + 1), y(i + 1), z + d(i + 1)], 0.26, 0.3, skin, { rough: 0.85, kind: 1 }); B.beam([-w(i + 1), y(i + 1), z + s * d(i + 1)], [w(i + 1), y(i + 1), z + s * d(i + 1)], 0.26, 0.3, skin, { rough: 0.85, kind: 1 })
  }
}
/** House that stands on the slope itself. */
function lodge(site: HillSite, t: Top): Sign {
  const { B, design: { clad } } = site, z = t.z - 4.6, gable = clad.kind !== 2, foot = Math.min(t.foot, t.y - 1.5)
  if (t.y - foot > 7) stilts(site, t, z); else B.box([0, (foot + t.y) / 2 - 0.1, z], [10.2, t.y - foot, 8], '#b0b2b1', { rough: 0.9, kind: 2 })
  room(B, { x: 0, y: t.y + 0.05, z, w: 9.6, d: 7.2, h: 3.2, glazed: 'wrap' }, clad); terrace(B, { x: 0, y: t.y + 0.02, z: t.z + 0.2, w: 9.8, d: 2.2 })
  if (gable) gableRoof(B, { x: 0, y: t.y + 3.4, z, w: 9.6, d: 7.2 }, clad.roof, clad)
  else { room(B, { x: -1.6, y: t.y + 3.7, z: z - 0.6, w: 6.2, d: 5.6, h: 2.7, glazed: 'wrap' }, clad); wingRoof(B, { x: -1.6, y: t.y + 6.5, z: z - 0.2, w: 7.8, d: 8.2 }, clad.roof, clad.frame); B.box([3.3, t.y + 3.6, z], [3.6, 0.3, 7.8], clad.roof, { rough: 0.6 }) }
  const gx = 9.4, g = site.ground(gx, z); wall(B, [gx - 2.6, g - 0.5, z + 2.4], [gx + 2.6, g - 0.5, z + 2.4], 3.3, clad); B.box([gx, g + 1.1, z], [5.2, 3.3, 4.8], clad.wall, { rough: 0.85, kind: clad.kind }); B.box([gx, g + 2.95, z], [6, 0.35, 5.8], clad.roof, { rough: 0.6 })
  return { p: [gable ? 0 : 3.1, gable ? t.y + 4.35 : t.y + 4.4, gable ? z + 3.75 : z + 3.4], w: gable ? 4.6 : 4.2, yaw: 0 }
}
/** Slim steel frame with a glass lift under a canopy that rises towards the valley. */
function mast(site: HillSite, t: Top): Sign {
  const { B, design: { clad, pierColor: c } } = site, z = t.z - 5, H = t.y - t.foot
  for (const s of SIDES) { B.beam([s * 3.1, t.foot - 1, z - 1.6], [s * 3.1, t.y + 4.2, z - 1.6], 0.5, 0.5, c, steel); B.beam([s * 4.6, t.foot - 1, z + 3.2], [s * 3.1, t.y - 0.4, z + 3.6], 0.5, 0.5, c, steel) }
  const n = Math.max(1, Math.round(H / 5)); for (let i = 0; i < n; i++) { const y0 = lerp(t.foot, t.y, i / n), y1 = lerp(t.foot, t.y, (i + 1) / n), w = (y: number) => lerp(4.6, 3.1, (y - t.foot) / H); for (const s of SIDES) { B.beam([s * 3.1, y1, z - 1.6], [s * w(y1), y1, z + 3.4], 0.24, 0.24, c, steel); B.beam([s * 3.1, y0, z - 1.6], [s * w(y1), y1, z + 3.4], 0.12, 0.12, c, steel) } B.beam([-3.1, y1, z - 1.6], [3.1, y1, z - 1.6], 0.24, 0.24, c, steel); B.beam([-w(y1), y1, z + 3.4], [w(y1), y1, z + 3.4], 0.24, 0.24, c, steel) }
  B.box([0, (t.foot + t.y) / 2 + 1.4, z - 2.6], [2.6, H + 4, 2.4], '#1a2835', { rough: 0.08, metal: 0.62, glow: 0.14 }); for (const s of SIDES) for (const f of SIDES) B.box([s * 1.35, (t.foot + t.y) / 2 + 1.4, z - 2.6 + f * 1.25], [0.14, H + 4, 0.14], clad.frame, steel)
  zigzag(B, { x: 0, z: z + 1, foot: t.foot + 0.6, top: t.y }, 2.8)
  room(B, { x: 0, y: t.y + 0.05, z: z + 1.2, w: 9, d: 5.8, h: 3.3, glazed: 'wrap' }, clad); terrace(B, { x: 0, y: t.y + 0.02, z: t.z + 0.4, w: 9.6, d: 2.4 }); wingRoof(B, { x: 0, y: t.y + 3.5, z: z + 2, w: 12.4, d: 11 }, clad.roof, clad.frame)
  return { p: [0, t.y + 5.75, z + 7.5], w: 7.6, yaw: 0 }
}
const TOWERS: Record<TowerKind, (site: HillSite, t: Top) => Sign> = { slabs, core, cores, lattice, lodge, mast, portal, shaft, flank, hood, open, fork, crown, tray, bridge }
/** Start tower on top of the in-run. */
export function buildTower(site: HillSite) {
  const s = station(site, inrunTop(site)), foot = Math.min(...[-5, 0, 5].flatMap((x) => [-6, 2].map((z) => site.ground(x, s.z + z))))
  site.signs.push(TOWERS[site.design.tower](site, { y: s.y, z: s.z, foot }))
}
