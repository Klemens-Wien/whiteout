import { CLEARED, type Builder, type V3 } from '../Builder.ts'
import { railing } from '../stands.ts'
import type { Cladding } from './designs.ts'
import { SIDES, mixV } from './site.ts'

const GLASS = '#1a2835', MULLION = '#dfe3e6', STEEL = '#79828b', metal = { metal: 0.45, rough: 0.5 }
/** A storey in the current frame of the builder: x, z = centre, y = floor, front = +z. */
export interface Room { x: number; y: number; z: number; w: number; d: number; h: number; glazed: 'front' | 'wrap' | 'round' | 'none' }

const span = (a: V3, b: V3) => ({ mid: mixV(a, b, 0.5), len: Math.hypot(b[0] - a[0], b[2] - a[2]), rot: [0, Math.atan2(-(b[2] - a[2]), b[0] - a[0]), 0] as V3 })
/** Glass front between two corners with sill, head and slim posts. */
export function glazing(B: Builder, a: V3, b: V3, h: number, frame = MULLION) {
  const { mid, len, rot } = span(a, b), n = Math.max(1, Math.round(len / 1.45))
  B.box([mid[0], mid[1] + h / 2, mid[2]], [len, h, 0.1], GLASS, { rot, rough: 0.08, metal: 0.62, glow: 0.12 })
  for (const y of [0.07, h - 0.07]) B.box([mid[0], mid[1] + y, mid[2]], [len, 0.14, 0.2], frame, { rot, rough: 0.45 })
  for (let k = 0; k <= n; k++) { const p = mixV(a, b, k / n); B.box([p[0], p[1] + h / 2, p[2]], [0.07, h, 0.22], frame, { rot, rough: 0.45 }) }
}
export function wall(B: Builder, a: V3, b: V3, h: number, c: { wall: string; kind: number }) {
  const { mid, len, rot } = span(a, b); B.box([mid[0], mid[1] + h / 2, mid[2]], [len + 0.2, h, 0.22], c.wall, { rot, rough: 0.82, kind: c.kind })
}
/** One storey: floor and ceiling plates, clad walls, glass where the view is. */
export function room(B: Builder, r: Room, c: Cladding) {
  const X = r.w / 2, Z = r.d / 2, at = (x: number, z: number): V3 => [r.x + x, r.y, r.z + z], FL = at(-X, Z), FR = at(X, Z), BL = at(-X, -Z), BR = at(X, -Z), glass = (a: V3, b: V3) => glazing(B, a, b, r.h, c.frame), solid = (a: V3, b: V3) => wall(B, a, b, r.h, c)
  for (const y of [-0.16, r.h + 0.02]) B.box([r.x, r.y + y, r.z], [r.w + 0.5, 0.32, r.d + 0.5], c.frame, { rough: 0.5 })
  if (r.glazed === 'none') { solid(FL, FR); solid(FR, BR); solid(BR, BL); solid(BL, FL); return }
  glass(FL, FR); if (r.glazed === 'round') { glass(FR, BR); glass(BR, BL); glass(BL, FL); return }
  solid(BR, BL); if (r.glazed === 'front') { solid(FR, BR); solid(BL, FL); return }
  for (const s of SIDES) { const front = at(s * X, Z), half = at(s * X, 0), back = at(s * X, -Z); glass(front, half); solid(half, back) }
}
/** Flat roof with an overhang, a coloured edge and technical units. */
export function flatRoof(B: Builder, r: { x: number; y: number; z: number; w: number; d: number }, color: string, trim: string) {
  B.box([r.x, r.y + 0.2, r.z], [r.w, 0.36, r.d], color, { rough: 0.5, kind: 6 }); B.box([r.x, r.y + 0.03, r.z + r.d / 2 + 0.03], [r.w + 0.06, 0.2, 0.08], trim, { rough: 0.4 })
  B.box([r.x - r.w * 0.24, r.y + 0.85, r.z - r.d * 0.2], [1.5, 0.95, 1.1], '#c3c9ce', { rough: 0.5, metal: 0.3, kind: 4 }); B.box([r.x + r.w * 0.2, r.y + 0.7, r.z - r.d * 0.25], [0.9, 0.7, 0.9], '#aab1b7', metal)
  for (const [k, h] of [[0.36, 3.4], [0.41, 2.2]] as const) B.beam([r.x + r.w * k, r.y + 0.3, r.z - r.d * 0.3], [r.x + r.w * k, r.y + h, r.z - r.d * 0.3], 0.06, 0.06, MULLION, metal)
}
/** Pitched roof along z with dark underside and snow on top. */
export function gableRoof(B: Builder, r: { x: number; y: number; z: number; w: number; d: number }, color: string, wallPaint: { wall: string; kind: number }) {
  const rise = r.w * 0.24, X = r.w / 2 + 0.9, Z = r.d / 2 + 1.1, slope = Math.atan2(rise, r.w / 2), len = Math.hypot(X, X * Math.tan(slope))
  for (const s of SIDES) B.box([r.x + (s * X) / 2, r.y + rise - (X / 2) * Math.tan(slope) + 0.16, r.z], [len, 0.26, Z * 2], color, { rot: [0, 0, -s * slope], rough: 0.7 })
  for (const s of SIDES) { const z = r.z + s * (r.d / 2 - 0.05), w = r.w / 2; B.mesh([r.x - w, r.y, z, r.x + w, r.y, z, r.x, r.y + rise, z], wallPaint.wall, { rough: 0.85, kind: wallPaint.kind }) }
  for (const s of SIDES) B.beam([r.x, r.y + rise + 0.1, r.z + s * Z], [r.x + s * 0.01, r.y + rise - 0.9, r.z + s * Z], 0.16, 0.16, color, { rough: 0.8 })
}
/** Canopy that rises towards the front. */
export function wingRoof(B: Builder, r: { x: number; y: number; z: number; w: number; d: number }, color: string, trim: string) {
  const tilt = -0.16; B.box([r.x, r.y + 0.65, r.z], [r.w, 0.3, r.d], color, { rot: [tilt, 0, 0], rough: 0.5, kind: 6 }); const front = r.y + 0.65 + (r.d / 2) * Math.sin(-tilt), z = r.z + (r.d / 2) * Math.cos(tilt)
  B.box([r.x, front, z + 0.05], [r.w + 0.1, 0.5, 0.12], trim, { rough: 0.4 }); for (let k = -3; k <= 3; k++) B.box([r.x + (k * r.w) / 7.4, r.y + 0.42, r.z], [0.14, 0.24, r.d * 0.94], '#d6dbdf', { rot: [tilt, 0, 0], ...metal })
  for (const k of [-0.3, 0, 0.3]) B.box([r.x + k * r.w, r.y + 0.52 + r.d * 0.22 * Math.sin(-tilt), r.z + r.d * 0.22], [1.6, 0.05, 0.16], '#fff3dc', { rot: [tilt, 0, 0], glow: 1, rough: 0.4 })
}
/** Platform with railing on three sides, open towards the back. */
export function terrace(B: Builder, r: { x: number; y: number; z: number; w: number; d: number }) {
  const X = r.w / 2, Z = r.d / 2; B.box([r.x, r.y - 0.12, r.z], [r.w, 0.24, r.d], '#98a0a7', { ...metal, glow: CLEARED })
  railing(B, [[r.x - X, r.y, r.z - Z], [r.x - X, r.y, r.z], [r.x - X, r.y, r.z + Z], [r.x - X / 2, r.y, r.z + Z], [r.x, r.y, r.z + Z], [r.x + X / 2, r.y, r.z + Z], [r.x + X, r.y, r.z + Z], [r.x + X, r.y, r.z], [r.x + X, r.y, r.z - Z]], 1.1)
}
/** Steel stairs that climb in flights between two landings, x = middle, z = distance of the two runs. */
export function zigzag(B: Builder, at: { x: number; z: number; foot: number; top: number }, run = 4.2) {
  const n = Math.max(1, Math.round((at.top - at.foot) / 3.1)), rise = (at.top - at.foot) / n
  for (let i = 0; i < n; i++) {
    const d = i % 2 ? -1 : 1, x0 = at.x - (d * run) / 2, x1 = at.x + (d * run) / 2, y0 = at.foot + i * rise, y1 = y0 + rise, z = at.z + (i % 2 ? 0.75 : -0.75)
    for (const e of [-0.6, 0.6]) { B.beam([x0, y0, z + e], [x1, y1, z + e], 0.08, 0.28, STEEL, metal); B.beam([x0, y0 + 1, z + e], [x1, y1 + 1, z + e], 0.05, 0.05, '#c7cdd2', metal) }
    for (let k = 0; k < 11; k++) B.box([x0 + d * run * ((k + 0.5) / 11), y0 + (rise * (k + 1)) / 11 - 0.06, z], [0.32, 0.05, 1.15], '#9aa2aa', { ...metal, glow: CLEARED })
    B.box([x1 + d * 0.7, y1 - 0.05, at.z], [1.4, 0.1, 2.8], '#9aa2aa', { ...metal, glow: CLEARED }); for (const e of [-1.4, 1.4]) B.beam([x1 + d * 1.4, y1, at.z + e], [x1 + d * 1.4, y1 + 1.05, at.z + e], 0.05, 0.05, '#c7cdd2', metal)
    B.beam([x1 + d * 1.4, y1 + 1.05, at.z - 1.4], [x1 + d * 1.4, y1 + 1.05, at.z + 1.4], 0.05, 0.05, '#c7cdd2', metal)
  }
  for (const s of SIDES) for (const e of [-1.45, 1.45]) B.beam([at.x + s * (run / 2 + 1.45), at.foot - 1, at.z + e], [at.x + s * (run / 2 + 1.45), at.top, at.z + e], 0.16, 0.16, STEEL, metal)
}
