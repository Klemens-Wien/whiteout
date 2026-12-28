import type { Builder, V3 } from './Builder.ts'
import { railing } from './stands.ts'

const CLAD = 4, CONCRETE = '#a7abaf', FRAME = '#e3e7eb', GLASS = '#1a2733', STEEL = '#828b95'
/** Rear wall of a grandstand along x. `at` turns a distance from the finish line into z, larger = further outside. */
export interface Rear { a: number; b: number; at: (d: number) => number; wall: number; top: number; bays: number; ground: (x: number, z: number) => number; accent: string }

/** Window band with frame and posts, flat on a wall that faces along z. */
function windows(B: Builder, c: V3, w: number, h: number, out: number) {
  B.box(c, [w, h, 0.14], GLASS, { rough: 0.1, metal: 0.6, glow: 0.12 })
  for (const s of [-1, 1]) B.box([c[0], c[1] + (s * h) / 2, c[2] + out * 0.08], [w + 0.2, 0.12, 0.26], FRAME, { rough: 0.5 })
  for (let k = 0, n = Math.round(w / 1.3); k <= n; k++) B.box([c[0] - w / 2 + (w * k) / n, c[1], c[2] + out * 0.08], [0.07, h, 0.12], FRAME, { rough: 0.5 })
}
/** Glass entrance under a canopy with a coloured sign. */
function entrance(B: Builder, x: number, y: number, z: number, out: number, accent: string) {
  windows(B, [x, y + 1.35, z + out * 0.1], 3.8, 2.6, out); B.box([x, y + 3.0, z + out * 1.2], [5, 0.2, 2.6], FRAME, { rough: 0.5 }); B.box([x, y + 2.86, z + out * 1.2], [3.6, 0.05, 0.3], '#fff0d8', { glow: 1, rough: 0.4 })
  B.box([x, y + 3.5, z + out * 2.3], [3.4, 0.7, 0.14], accent, { rough: 0.45 }); for (const s of [-1, 1]) B.beam([x + s * 2.3, y - 0.6, z + out * 2.3], [x + s * 2.3, y + 3, z + out * 2.3], 0.12, 0.12, STEEL, { metal: 0.6 })
}
/** Outside steel stairs: flights that change direction on landings. */
function stairs(B: Builder, x: number, foot: number, z: number, out: number, flights: number) {
  const run = 5.4, rise = 3.5, z0 = z + out * 0.9, z1 = z + out * 2.3, zm = (z0 + z1) / 2
  for (let f = 0; f < flights; f++) {
    const d = f % 2 ? -1 : 1, x0 = x - d * run / 2, x1 = x + d * run / 2, y0 = foot + f * rise, y1 = y0 + rise
    for (const e of [z0, z1]) { B.beam([x0, y0, e], [x1, y1, e], 0.1, 0.3, STEEL, { metal: 0.6 }); railing(B, [[x0, y0 + 0.1, e], [x, (y0 + y1) / 2 + 0.1, e], [x1, y1 + 0.1, e]], 1) }
    for (let k = 0; k < 19; k++) B.box([x0 + d * run * ((k + 0.5) / 19), y0 + rise * ((k + 1) / 19) - 0.08, zm], [0.3, 0.05, 1.35], '#9aa2aa', { metal: 0.55 })
    B.box([x1 + d * 0.75, y1, zm], [1.5, 0.12, 1.7], '#9aa2aa', { metal: 0.55 }); railing(B, [[x1, y1 + 0.05, z1], [x1 + d * 1.5, y1 + 0.05, z1], [x1 + d * 1.5, y1 + 0.05, z0]], 1); for (const e of [z0, z1]) B.beam([x1 + d * 1.4, foot - 1, e], [x1 + d * 1.4, y1, e], 0.14, 0.14, STEEL, { metal: 0.6 })
  }
}
/** Rear of the grandstand: ribbed metal over a concrete base, two storeys of windows, entrances and stairs. Returns the line for the partner band. */
export function standRear(B: Builder, r: Rear): V3[] {
  const cx = (r.a + r.b) / 2, w = r.b - r.a, bay = w / r.bays, z = r.at(r.wall), out = Math.sign(r.at(r.wall + 1) - z), low = Math.min(...[r.a, cx, r.b].map((x) => r.ground(x, z)))
  B.box([cx, (r.top + low) / 2 - 0.5, z], [w, r.top - low + 1, 0.35], '#5b6a7d', { kind: CLAD, metal: 0.35, rough: 0.55 }); B.box([cx, low / 2 + 1.2, z + out * 0.25], [w, 4.4 - low, 0.5], CONCRETE, { rough: 0.9 }); B.box([cx, 3.5, z + out * 0.3], [w, 0.16, 0.66], FRAME, { rough: 0.5 })
  for (let i = 0; i < r.bays; i++) {
    const x = r.a + bay * (i + 0.5), g = r.ground(x, z + out * 2), storeys = r.top > 12 ? [5.4, 8.9] : [5.4]; if (i % 4 === 2) stairs(B, x, g, z + out * 0.3, out, 2); else if (i % 2 === 0) entrance(B, x, g, z + out * 0.5, out, r.accent)
    else { B.box([x - 1.6, g + 1.1, z + out * 0.52], [1.1, 2.2, 0.08], '#6b747d', { metal: 0.4 }); for (let k = 0; k < 6; k++) B.box([x + 1.4, g + 1.2 + k * 0.2, z + out * 0.54], [1.8, 0.05, 0.12], '#7c858e', { metal: 0.5 }) }
    for (const y of storeys) windows(B, [x, y, z + out * 0.24], bay - 1.7, 1.7, out)
  }
  const ends: V3[] = [[r.a, r.top - 3.1, z + out * 0.45], [r.b, r.top - 3.1, z + out * 0.45]]; return out > 0 ? ends : ends.reverse()
}
export interface Block { x: number; z: number; foot: number; w: number; d: number; h: number }
/** Timber side walls of the finish tower with windows on every floor, white floor edges, roof rail and aerials. */
export function towerSides(B: Builder, t: Block) {
  for (const s of [-1, 1]) {
    const x = t.x + s * (t.w / 2 + 0.06); for (const e of [-1, 1]) B.box([x, t.foot + t.h / 2, t.z + e * (t.d / 2 - 0.2)], [0.2, t.h, 0.5], '#2c2a28', { rough: 0.6 })
    for (let i = 0; i < 3; i++) { const y = t.foot + 3.6 + i * 4.3; B.box([x + s * 0.02, y, t.z], [0.12, 1.7, t.d - 2.4], GLASS, { rough: 0.1, metal: 0.6, glow: 0.12 }); for (let k = -2; k <= 2; k++) B.box([x + s * 0.08, y, t.z + k * (t.d - 2.4) / 4], [0.14, 1.8, 0.08], FRAME, { rough: 0.5 }); for (const e of [-0.9, 0.9]) B.box([x + s * 0.1, y + e, t.z], [0.22, 0.1, t.d - 2.2], FRAME, { rough: 0.5 }); B.box([x + s * 0.2, y + 1.75, t.z], [0.5, 0.3, t.d + 0.6], FRAME, { rough: 0.5 }) }
  }
  const y = t.foot + t.h + 0.75, X = t.w / 2 + 0.7, Z = t.d / 2 + 1; railing(B, [[t.x - X, y, t.z - Z], [t.x, y, t.z - Z], [t.x + X, y, t.z - Z], [t.x + X, y, t.z], [t.x + X, y, t.z + Z], [t.x, y, t.z + Z], [t.x - X, y, t.z + Z], [t.x - X, y, t.z], [t.x - X, y, t.z - Z]], 1)
  for (const [dx, h] of [[-6.4, 5.2], [-5.6, 3.4], [6.6, 4.2]] as const) B.beam([t.x + dx, y, t.z - 1], [t.x + dx, y + h, t.z - 1], 0.07, 0.07, '#d5dade', { metal: 0.6 }); for (const dx of [-3.4, 5.4]) B.box([t.x + dx, y + 0.5, t.z + 2.6], [1.5, 1.1, 1.1], '#c4cacf', { rough: 0.55, metal: 0.3 })
}
/** Side wall of the stand that rises with the rows. `front` and `rear` are z, `x` is the outer face. */
export function gable(B: Builder, g: { x: number; front: number; rear: number; top: number }) {
  const turn = B.origin.clone(); B.origin.makeRotationY(Math.PI / 2)
  const line: [number, number][] = [[-g.front, -1.2], [-g.front, 1.5], [-g.rear, g.top], [-g.rear, -1.2]]
  B.sweep(g.front < g.rear ? line : line.slice().reverse(), [{ p: [0, 0, g.x - 0.15] }, { p: [0, 0, g.x + 0.15] }], '#5b6a7d', { kind: CLAD, metal: 0.35, rough: 0.55 })
  B.beam([-g.front, 1.5, g.x], [-g.rear, g.top, g.x], 0.3, 0.3, FRAME, { rough: 0.5 }); B.origin.copy(turn)
}
/** Steel purlins and rows of lamps on the underside of the stand roof. */
export function roofUnderside(B: Builder, r: { a: number; b: number; y: (d: number) => number; at: (d: number) => number; from: number; to: number; rot: number }) {
  const cx = (r.a + r.b) / 2, w = r.b - r.a
  for (let d = r.from; d <= r.to; d += 2.6) B.box([cx, r.y(d) - 0.24, r.at(d)], [w + 2, 0.22, 0.14], '#c3cad1', { metal: 0.5, rough: 0.5, rot: [r.rot, 0, 0] })
  for (const d of [r.from + 3.9, r.from + 11.7]) for (let x = r.a + 3; x < r.b - 2; x += 6) B.box([x, r.y(d) - 0.3, r.at(d)], [2.6, 0.07, 0.24], '#fff2dc', { glow: 1, rough: 0.4, rot: [r.rot, 0, 0] })
}
