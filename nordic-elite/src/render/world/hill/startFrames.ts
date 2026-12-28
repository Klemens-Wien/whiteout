import { CLEARED, type V3 } from '../Builder.ts'
import { railing } from '../stands.ts'
import { loft } from './inrun.ts'
import { flatRoof, glazing, room, terrace, zigzag } from './rooms.ts'
import { DECK_HALF, SIDES, inrunTop, mixV, station, type HillSite, type Sign } from './site.ts'
import { windWalls } from './startHouses.ts'
import { legFrame, type Top } from './tower.ts'

const steel = { metal: 0.45, rough: 0.5 }, GLASS = '#1a2835'
/** Open steel frame without a house: platforms, two side walls and a cross beam over the gates. */
export function open(site: HillSite, t: Top): Sign {
  const { B, accent, design: { clad, pierColor: c } } = site, z = legFrame(site, t); zigzag(B, { x: 0, z: z - 1.4, foot: t.foot + 0.8, top: t.y - 0.5 }, 3.4)
  terrace(B, { x: 0, y: t.y + 0.02, z: z - 0.6, w: 9.6, d: 8.6 }); windWalls(site, 18, 2.6)
  for (const s of SIDES) { for (const f of [-3.2, 2.6]) B.beam([s * 3.6, t.y - 0.6, z + f], [s * 3.6, t.y + 5.4, z + f], 0.3, 0.3, c, steel); B.beam([s * 3.6, t.y + 5.4, z - 3.4], [s * 3.6, t.y + 5.4, z + 2.8], 0.26, 0.3, c, steel); B.beam([s * 3.6, t.y + 2.4, z - 3.2], [s * 3.6, t.y + 5.2, z + 2.6], 0.14, 0.14, c, steel); for (let k = 0; k < 4; k++) B.box([s * 3.72, t.y + 1.4 + k * 1.02, z - 0.3], [0.1, 0.94, 5.6], k === 3 ? accent : clad.wall, { rough: 0.55, kind: clad.kind }) }
  for (const f of [-3.2, 2.6]) B.beam([-3.8, t.y + 5.4, z + f], [3.8, t.y + 5.4, z + f], 0.3, 0.4, c, steel); room(B, { x: 0, y: t.y + 0.05, z: z - 2.6, w: 3.4, d: 2.8, h: 2.5, glazed: 'front' }, clad)
  B.beam([3.6, t.y + 5.4, z - 3], [3.6, t.y + 11.4, z - 3], 0.16, 0.16, '#d5dade', steel); site.flags.push({ p: [-3.6, t.y + 8.6, z - 3], h: 2.8 }); B.beam([-3.6, t.y + 5.4, z - 3], [-3.6, t.y + 8.7, z - 3], 0.1, 0.1, '#d5dade', steel)
  return { p: [0, t.y + 5.42, z + 2.84], w: 6.6, yaw: 0 }
}
/** Two tall concrete slabs left and right of the in-run, a lift shaft in glass and a lookout high above the gates. */
export function fork(site: HillSite, t: Top): Sign {
  const { B, accent, design: { clad, pierColor } } = site, z = t.z - 2.6, top = t.y + 13, paint = { rough: 0.86, kind: 2 }, ring = (x: number, y: number, d: number): V3[] => [[x - 0.75, y, z - d], [x + 0.75, y, z - d], [x + 0.75, y, z + d], [x - 0.75, y, z + d]]
  for (const s of SIDES) { loft(B, [ring(s * 4.6, t.foot - 1.5, 4.6), ring(s * 4.4, t.y - 4, 3.9), ring(s * 4.4, top, 3.4)], pierColor); for (let y = t.foot + 6; y < top - 3; y += 6) B.box([s * 5.24, y, z], [0.14, 3.4, 1.1], GLASS, { rough: 0.1, metal: 0.62, glow: 0.12 }); B.box([s * 4.4, top + 0.12, z], [1.8, 0.24, 7.2], clad.frame, { rough: 0.5 }) }
  B.box([0, (t.foot + top) / 2 - 1, z - 3], [2.7, top - t.foot + 1, 2.4], GLASS, { rough: 0.1, metal: 0.6, glow: 0.12 }); for (const x of [-1.4, 0, 1.4]) B.box([x, (t.foot + top) / 2 - 1, z - 4.25], [0.14, top - t.foot + 1, 0.16], clad.frame, steel); for (let y = t.foot + 3; y < top; y += 3.6) B.box([0, y, z - 4.25], [2.9, 0.16, 0.18], clad.frame, steel)
  for (let y = t.foot + 7; y < t.y - 5; y += 7) B.box([0, y, z - 0.4], [7.6, 0.8, 1.6], pierColor, paint); B.box([0, t.y - 0.3, z - 0.6], [7.8, 0.5, 6.4], pierColor, paint); terrace(B, { x: 0, y: t.y + 0.02, z: t.z + 0.4, w: DECK_HALF * 2 + 2, d: 1.6 })
  room(B, { x: 0, y: t.y + 0.05, z: z - 1, w: 7, d: 2.6, h: 2.9, glazed: 'front' }, clad); room(B, { x: 0, y: t.y + 7.2, z: z + 0.2, w: 7.2, d: 5.6, h: 3, glazed: 'round' }, clad); B.box([0, t.y + 6.7, z + 0.6], [7.4, 0.5, 7.4], clad.frame, { rough: 0.5 }); glazing(B, [-3.4, t.y + 7, z + 4.2], [3.4, t.y + 7, z + 4.2], 1.1, clad.frame)
  flatRoof(B, { x: 0, y: t.y + 10.4, z: z + 0.2, w: 7.2, d: 6.6 }, clad.roof, accent); railing(B, [[-3.4, t.y + 10.8, z + 3], [0, t.y + 10.8, z + 3], [3.4, t.y + 10.8, z + 3]], 1.1); site.flags.push({ p: [4.4, top + 4, z], h: 3 }); B.beam([4.4, top, z], [4.4, top + 4.2, z], 0.12, 0.12, '#d5dade', steel)
  return { p: [0, t.y + 6.72, z + 4.33], w: 4.6, yaw: 0 }
}
/** Slim concrete blades that carry a dark timber cabin; it widens upwards and hangs over the start like a crown. */
export function crown(site: HillSite, t: Top): Sign {
  const { B, accent, side, design: { clad, pierColor } } = site, z = t.z - 2, paint = { rough: 0.86, kind: 2 }, ring = (x: number, y: number, w: number, d: number, dz = 0): V3[] => [[x - w, y, z + dz - d], [x + w, y, z + dz - d], [x + w, y, z + dz + d], [x - w, y, z + dz + d]]
  for (const s of SIDES) loft(B, [ring(s * 2.7, t.foot - 1.5, 0.45, 5), ring(s * 2.7, t.y - 1, 0.4, 2.8, -0.6)], pierColor); for (let y = t.foot + 7; y < t.y - 4; y += 7) B.box([0, y, z - 1], [5, 0.7, 1.4], pierColor, paint)
  B.box([0, t.y - 0.5, z - 0.6], [8.6, 0.7, 7.2], pierColor, paint); terrace(B, { x: 0, y: t.y + 0.02, z: t.z + 0.9, w: DECK_HALF * 2 + 2.6, d: 1.8 })
  for (const s of SIDES) loft(B, [ring(s * 3.7, t.y - 0.6, 0.18, 3.4), ring(s * 4.1, t.y + 3.4, 0.18, 3.9, 0.2)], clad.wall, { kind: clad.kind }); room(B, { x: 0, y: t.y + 0.05, z: z - 1.6, w: 7, d: 3, h: 3, glazed: 'front' }, clad)
  loft(B, [ring(0, t.y + 3.2, 4.4, 4, 0.2), ring(0, t.y + 5.9, 5.5, 4.9, 0.4)], clad.wall, { kind: clad.kind }); glazing(B, [-3.6, t.y + 3.75, z + 4.75], [3.6, t.y + 3.75, z + 4.75], 1.4, clad.frame); for (const s of SIDES) B.box([s * 5.02, t.y + 4.5, z + 0.2], [0.24, 1.3, 5], GLASS, { rough: 0.08, metal: 0.62, glow: 0.14 })
  flatRoof(B, { x: 0, y: t.y + 5.9, z: z + 0.4, w: 11.8, d: 10.6 }, clad.roof, accent); const x = side * 6.4; loft(B, [ring(x, t.y - 3.6, 1.7, 2.4, 1.6), ring(x, t.y - 0.4, 2.1, 2.8, 1.6)], clad.wall, { kind: clad.kind }); flatRoof(B, { x, y: t.y - 0.4, z: z + 1.6, w: 4.8, d: 6.2 }, clad.roof, accent); glazing(B, [x - 1.6, t.y - 2.5, z + 4.3], [x + 1.6, t.y - 2.5, z + 4.3], 1.3, clad.frame)
  B.beam([x, site.ground(x, z + 1.6) - 1, z + 1.6], [x, t.y - 3.6, z + 1.6], 1.1, 1.1, pierColor, { ...paint, round: 16 }); for (const [a, h] of [[-3.4, 5.4], [3, 7.6]] as const) B.beam([a, t.y + 6, z - 1.6], [a, t.y + 6 + h, z - 1.6], 0.14, 0.14, '#4a5259', steel)
  zigzag(B, { x: -side * 6.4, z: z - 1, foot: site.ground(-side * 6.4, z - 1) + 0.2, top: t.y }, 2.4); return { p: [0, t.y + 5.4, z + 5.16], w: 5.4, yaw: 0 }
}
/** Steel lattice with a broad stair deck beside the track, dark grid panels outside and a white concrete frame at the very top. */
export function tray(site: HillSite, t: Top): Sign {
  const { B, accent, side, design: { clad, pierColor: c } } = site, z = legFrame(site, t), top = inrunTop(site), X = DECK_HALF + 0.4, W = 3.4, wide = side * (X + W); zigzag(B, { x: 0, z: z - 1.4, foot: t.foot + 0.8, top: t.y - 0.5 }, 3.4)
  for (let i = 0; i < 9; i++) {
    const a = station(site, top - 1 - i * 2.4), b = station(site, top - 1 - (i + 1) * 2.4), h = (k: number) => (k < 7 ? 2.3 : 2.3 - (k - 7) * 0.6), out = (k: number) => (k < 7 ? wide : side * (X + W * (1 - (k - 7) / 2.4)))
    for (let k = 0; k < 5; k++) { const p = mixV([side * X, a.y - 0.5, a.z], [side * X, b.y - 0.5, b.z], (k + 0.5) / 5); B.box([(side * X + out(i)) / 2, p[1], p[2]], [Math.abs(out(i) - side * X), 0.08, 0.46], '#7f8890', { ...steel, glow: CLEARED }) }
    for (const [x0, x1] of [[out(i), out(i + 1)], [-side * X, -side * X]] as const) { B.mesh([x0, a.y - 1.9, a.z, x1, b.y - 1.9, b.z, x1, b.y + h(i + 1), b.z, x0, a.y - 1.9, a.z, x1, b.y + h(i + 1), b.z, x0, a.y + h(i), a.z], clad.wall, { rough: 0.55, kind: clad.kind }); B.beam([x0, a.y + h(i), a.z], [x1, b.y + h(i + 1), b.z], 0.14, 0.14, clad.frame, steel); B.beam([x0, a.y - 1.9, a.z], [x0, a.y + h(i), a.z], 0.16, 0.16, c, steel) }
    if (i % 3 === 0 && i > 0) { const g = site.ground(wide, a.z) - 0.8; B.beam([wide, g, a.z], [out(i), a.y - 1.9, a.z], 0.34, 0.34, c, steel); B.beam([wide, g + 0.8, a.z], [side * X, a.y - 2, a.z], 0.2, 0.2, c, steel); B.beam([-side * X, a.y - 2, a.z], [out(i), a.y - 2, a.z], 0.24, 0.3, c, steel) }
  }
  const white = { rough: 0.7, kind: 2 }, w = '#e4e6e6', x = side * (W / 2), half = X + W / 2; for (const e of [x - half, x + half]) B.box([e, t.y + 1.2, z - 1], [0.5, 4.6, 4.4], w, white); B.box([x, t.y + 3.7, z - 1], [half * 2 + 0.5, 0.55, 4.8], w, white); B.box([x, t.y + 1.2, z - 3], [half * 2, 4.6, 0.4], w, white); B.box([x, t.y - 0.3, z - 0.8], [half * 2, 0.4, 5], w, white)
  glazing(B, [x - 1.6, t.y + 0.1, z - 2.7], [x + 1.6, t.y + 0.1, z - 2.7], 2.6, clad.frame); railing(B, [[x - half, t.y + 4, z + 1.2], [x, t.y + 4, z + 1.2], [x + half, t.y + 4, z + 1.2]], 1.05); B.box([x, t.y + 3.45, z + 1.4], [half * 2 + 0.5, 0.12, 0.1], accent, { rough: 0.4 })
  return { p: [x, t.y + 3.72, z + 1.44], w: 4.2, yaw: 0 }
}
