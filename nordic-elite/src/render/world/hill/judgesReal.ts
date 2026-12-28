import { CLEARED, type V3 } from '../Builder.ts'
import { railing } from '../stands.ts'
import { loft } from './inrun.ts'
import { flatRoof, glazing, room, terrace, wall, zigzag } from './rooms.ts'
import { SIDES, type HillSite } from './site.ts'
import type { Plot } from './judges.ts'

const steel = { metal: 0.45, rough: 0.5 }, GLASS = '#1a2835', pane = { rough: 0.08, metal: 0.62, glow: 0.14 }
/** Light timber tower whose roof falls towards the valley as a stepped terrace, with coloured bays and galleries at the back. */
export function slant({ B, design: { judgesClad: c }, accent }: HillSite, { foot, down }: Plot) {
  const X = 4.6, Z = 3.2, n = 6, h = 3.15, top = (x: number) => foot + 3.4 + n * h - (x * down + X) * 0.62
  B.box([-down * 1.2, foot + 1.6, -0.6], [X * 1.3, 4.4, Z * 1.5], '#b4b8bb', { rough: 0.9, kind: 2 }); for (const x of [-X + 0.4, 0, X - 0.4]) for (const z of [-Z + 0.4, Z - 0.4]) { B.beam([x, foot - 3, z], [x, foot + 1.6, z], 0.5, 0.5, accent, { rough: 0.7 }); B.beam([x, foot + 1.6, z], [x, foot + 3.6, z], 0.5, 0.5, c.wall, { rough: 0.8 }) }
  for (const s of SIDES) B.mesh([-X, foot + 3.4, s * Z, X, foot + 3.4, s * Z, X, top(X), s * Z, -X, foot + 3.4, s * Z, X, top(X), s * Z, -X, top(-X), s * Z], c.wall, { rough: 0.8, kind: c.kind })
  for (const s of SIDES) B.mesh([s * X, foot + 3.4, -Z, s * X, foot + 3.4, Z, s * X, top(s * X), Z, s * X, foot + 3.4, -Z, s * X, top(s * X), Z, s * X, top(s * X), -Z], c.wall, { rough: 0.8, kind: c.kind })
  B.mesh([-X, top(-X), -Z, X, top(X), -Z, X, top(X), Z, -X, top(-X), -Z, X, top(X), Z, -X, top(-X), Z], '#8f979e', { ...steel, glow: CLEARED })
  for (let i = 0; i < n; i++) { const y = foot + 3.9 + i * h; if (i > 0) B.box([0, y - 0.42, 0], [X * 2 + 0.1, 0.1, Z * 2 + 0.1], '#8a7a62', { rough: 0.8 }); for (const x of [-3, -0.2, 2.6]) { if (top(x) < y + 2.5) continue; const bay = (i + Math.round(x)) % 3 === 0; B.box([x, y + 1.1, Z + (bay ? 0.32 : 0.06)], [2.1, 1.9, bay ? 0.66 : 0.14], accent, { rough: 0.6 }); B.box([x, y + 1.1, Z + (bay ? 0.67 : 0.14)], [1.8, 1.6, 0.06], GLASS, pane) } if (top(-down * X) > y + 2.6) B.box([-down * (X + 0.06), y + 1.1, 0.4], [0.14, 1.7, 3.2], GLASS, pane) }
  const steps = 9; for (let i = 0; i < steps; i++) { const x = -X + ((i + 0.5) / steps) * X * 2; B.box([x, top(x) + 0.35, 0.4], [(X * 2) / steps, 0.3, Z * 1.6], '#b6bdc3', { ...steel, glow: CLEARED }) }
  for (const s of SIDES) railing(B, [-X, 0, X].map((x): V3 => [x, top(x) + 0.5, s * Z]), 1.1); for (let i = 1; i <= n; i++) { const y = foot + 0.6 + i * h; if (top(X * down) > y - 1) terrace(B, { x: down * (X + 1), y, z: -1.2, w: 2, d: 4 }) }
}
/** Slim white concrete shaft with a dark wedge on top that leans out over the slope. */
export function wedge({ B, design: { judgesClad: c }, accent }: HillSite, { foot, down }: Plot) {
  const ring = (x: number, y: number, w: number, d: number, dz: number, rise = 0): V3[] => [[x - w, y, dz - d], [x + w, y, dz - d], [x + w, y + rise, dz + d], [x - w, y + rise, dz + d]], y = foot + 11.4
  loft(B, [ring(0, foot - 6, 2.9, 2.7, 0), ring(0, y + 1, 2.5, 2.5, 0)], '#e9ebeb'); for (const [h, x, w] of [[2.2, -0.9, 1.1], [5.4, 0.7, 1.6], [8.6, -0.5, 2]] as const) { B.box([x, foot + h, 2.62 - h * 0.012], [w, 1.5, 0.2], GLASS, pane); B.box([down * 2.66, foot + h + 1.2, x * 0.8], [0.24, 1.7, w], GLASS, pane) }
  loft(B, [ring(down * 0.8, y, 3.5, 3.1, 0.5, 0.9), ring(down * 1.4, y + 3.4, 4.3, 3.7, 1.1, 0.4), ring(down * 1.9, y + 8.2, 4.9, 4.2, 1.6)], c.wall, { rough: 0.6, kind: c.kind })
  for (const [h, w, d, dx] of [[2.2, 3.7, 4.42, 1.3], [5.5, 4.2, 5.28, 1.65]] as const) { glazing(B, [down * dx - w, y + h, d], [down * dx + w, y + h, d], 1.55, c.frame); for (let k = -2; k <= 2; k++) B.box([down * (dx + w + (h > 3 ? 0.32 : 0.5)), y + h + 0.8, 1.2 + k * 1.1], [0.2, 1.3, 0.8], GLASS, pane) }
  flatRoof(B, { x: down * 1.9, y: y + 8.1, z: 1.6, w: 10, d: 8.6 }, c.roof, accent); terrace(B, { x: down * 4, y: y - 1.4, z: 0.4, w: 3.4, d: 5 }); railing(B, [[down * 1.9 - 4.4, y + 8.5, 5.4], [down * 1.9, y + 8.5, 5.4], [down * 1.9 + 4.4, y + 8.5, 5.4]], 1.05)
}
/** Weathered timber box of two storeys on one rounded concrete foot, with an open deck and antennas on top. */
export function crate({ B, design: { judgesClad: c }, accent }: HillSite, { foot, down }: Plot) {
  const y = foot + 6.6, X = 3.5, Z = 3.3; B.beam([0, foot - 5, 0], [0, y, 0], 5.4, 5.4, '#a9a79f', { round: 24, rough: 0.9, kind: 2 }); B.box([0, y - 0.2, 0.3], [X * 2 + 1, 0.4, Z * 2 + 1.4], c.frame, { rough: 0.85, kind: 1 })
  room(B, { x: 0, y, z: 0, w: X * 2, d: Z * 2, h: 3, glazed: 'none' }, c); room(B, { x: 0, y: y + 3.3, z: 0.2, w: X * 2 + 0.6, d: Z * 2 + 0.6, h: 3, glazed: 'wrap' }, c)
  for (const h of [3.3, 5.7]) { B.box([0, y + h + 0.4, Z + 0.62], [X * 2 + 0.8, 0.85, 0.14], c.wall, { rough: 0.85, kind: c.kind }); for (const s of SIDES) B.box([s * (X + 0.38), y + h + 0.4, 1.6], [0.14, 0.85, Z + 0.8], c.wall, { rough: 0.85, kind: c.kind }) }
  for (const k of [-2, 0, 2]) B.box([k, y + 1.7, Z + 0.14], [1.3, 1.2, 0.08], GLASS, pane); for (const s of SIDES) B.beam([s * 2, foot + 3.4, 1.6], [s * 3, y - 0.3, Z + 0.4], 0.3, 0.3, c.frame, { rough: 0.8 })
  flatRoof(B, { x: 0, y: y + 6.5, z: 0.2, w: X * 2 + 1.8, d: Z * 2 + 1.8 }, c.roof, accent); railing(B, [[-X, y + 6.9, -Z], [-X, y + 6.9, Z], [0, y + 6.9, Z], [X, y + 6.9, Z], [X, y + 6.9, -Z]], 1.05, '#6d5540')
  B.beam([-down * 2.4, y + 6.8, -1.6], [-down * 2.4, y + 13.4, -1.6], 0.2, 0.2, '#8d969f', steel); for (const [h, w] of [[9.4, 2.6], [11, 1.8], [12.4, 1.1]] as const) B.beam([-down * 2.4 - w / 2, y + h, -1.6], [-down * 2.4 + w / 2, y + h, -1.6], 0.09, 0.09, '#8d969f', steel)
}
/** Light grey cabin with a window band and cut corners high up on an open frame with timber floors. */
export function perch({ B, design: { judgesClad: c }, accent }: HillSite, { foot, down }: Plot) {
  const y = foot + 12.4, X = 3.1, Z = 2.7, oct = (h: number, w: number, d: number, cut = 1.3): V3[] => [[-w, h, -d], [w, h, -d], [w, h, d - cut], [w - cut, h, d], [-w + cut, h, d], [-w, h, d - cut]]
  for (const x of [-X, X]) for (const z of [-Z, Z]) B.beam([x, foot - 4, z], [x, y, z], 0.62, 0.62, '#75726c', { rough: 0.88, kind: 2 }); B.box([-down * 0.9, foot + 4.6, -0.7], [2.6, 15.4, 2.6], '#5a564f', { rough: 0.88, kind: 2 })
  for (const h of [3, 6.2, 9.4]) { B.box([0, foot + h, 0], [X * 2 + 1.6, 0.3, Z * 2 + 1.6], '#7a5a3c', { rough: 0.85, kind: 1 }); railing(B, ([[-1, -1], [-1, 1], [0, 1], [1, 1], [1, -1]] as const).map(([a, b]): V3 => [a * (X + 0.7), foot + h + 0.15, b * (Z + 0.7)]), 1.05, '#6d5540') }
  for (const s of SIDES) B.beam([s * X, foot + 9.6, Z], [s * X, y, Z + 1.5], 0.26, 0.26, '#6b747c', steel)
  for (const [i, h] of [0, 3.1].entries()) { const w = 4.7 - i * 0.6, d = 4.1 - i * 0.5; loft(B, [oct(y + h, w, d), oct(y + h + 1.05, w + 0.1, d + 0.1)], c.wall); loft(B, [oct(y + h + 1.05, w - 0.12, d - 0.12), oct(y + h + 2.45, w - 0.12, d - 0.12)], GLASS); loft(B, [oct(y + h + 2.45, w + 0.1, d + 0.1), oct(y + h + 3.05, w + 0.25, d + 0.25)], c.wall); for (let k = -3; k <= 3; k++) { B.box([(k * (w - 1.35)) / 3, y + h + 1.75, d - 0.06], [0.12, 1.45, 0.14], c.frame, steel); for (const s of SIDES) B.box([s * (w - 0.06), y + h + 1.75, -0.6 + (k * (d - 0.9)) / 3], [0.14, 1.45, 0.12], c.frame, steel) } }
  loft(B, [oct(y + 6.15, 4.7, 4.1), oct(y + 6.5, 4.7, 4.1)], c.roof); B.box([0, y + 6.35, 4.14], [6.4, 0.22, 0.1], accent, { rough: 0.4 }); railing(B, [[-3.6, y + 6.5, 3], [0, y + 6.5, 3.4], [3.6, y + 6.5, 3]], 1.05); B.beam([2.6, y + 6.4, -2], [2.6, y + 12, -2], 0.14, 0.14, '#d5dade', steel); B.box([2.6, y + 11, -1.8], [1.6, 0.9, 0.3], '#39424a', steel)
}
/** White cube, open like a frame, with glass towards hill and valley on a long ribbed bar that rests on slanting legs. */
export function cube({ B, design: { judgesClad: c } }: HillSite, { foot, down }: Plot) {
  const y = foot + 8.6, white = { rough: 0.45, kind: 6 }, X = 4.2, Z = 3.8, H = 9.8, cx = down * 3.4
  B.box([-down * 5.6, y - 2.1, -0.4], [26, 4.1, 7], c.wall, { rough: 0.7, kind: c.kind }); B.box([-down * 5.6, y + 0.05, -0.4], [26.4, 0.24, 7.4], '#e6e9ec', white)
  for (let k = 0; k < 9; k++) B.box([-down * (16.5 - k * 2), y - 2, 3.16], [0.95, 2.1, 0.1], GLASS, pane)
  for (const [a, b] of [[4.2, 6.6], [3.6, 5], [3, 2.6], [2.4, 0.4]] as const) for (const z of [-2.4, 1.6]) B.beam([down * a, foot - 5, z * 0.5 - 0.3], [down * b, y - 4.1, z], 0.42, 0.42, '#aeb6bc', { ...steel, round: 12 })
  B.box([cx - down * X, y + H / 2, -0.2], [0.7, H, Z * 2], '#f3f5f6', white); B.box([cx, y + H / 2, -Z], [X * 2, H, 0.6], '#f3f5f6', white); B.box([cx, y + H, 0], [X * 2 + 0.7, 0.7, Z * 2 + 0.6], '#f3f5f6', white); B.box([cx + down * 0.8, y + 0.3, 1], [X * 2 + 3.4, 0.7, Z * 2 + 3], '#f3f5f6', white)
  for (let i = 0; i < 3; i++) { const h = y + 0.65 + i * 3.05; if (i > 0) B.box([cx, h - 0.12, 0], [X * 2 - 0.4, 0.22, Z * 2 - 0.3], '#cfd5da', white); glazing(B, [cx - X + 0.3, h, Z], [cx + X, h, Z], 2.85, '#aeb8bf'); glazing(B, [cx + down * X, h, Z], [cx + down * X, h, -Z + 0.3], 2.85, '#aeb8bf'); B.box([cx, h + 2.62, 0.4], [X * 1.6, 0.06, 0.24], '#ffe9c4', { glow: 1, rough: 0.4 }) }
  const e = X * 1 + 2.1; railing(B, [[cx - down * 2.4, y + 0.66, Z + 1.35], [cx + down * 0.6, y + 0.66, Z + 1.35], [cx + down * (e + 0.2), y + 0.66, Z + 1.35], [cx + down * (e + 0.2), y + 0.66, 0], [cx + down * (e + 0.2), y + 0.66, -2]], 1.1)
  B.box([cx, y + H + 1, -1], [2.4, 1.2, 1.8], '#c3c9ce', { ...steel, kind: 4 }); B.beam([cx + 2, y + H, -2], [cx + 2, y + H + 4.6, -2], 0.08, 0.08, '#d5dade', steel)
}
/** Dark tower with a leaning roof and a round stair drum, two long commentary pods on stilts beside it. */
export function slate({ B, design: { judgesClad: c } }: HillSite, { foot, down }: Plot) {
  const X = 3.6, Z = 3.4, H = 17, hi = foot + H + 2.6, lo = foot + H; const top = (z: number) => (z > 0 ? hi : lo)
  B.box([0, foot + H / 2, 0], [X * 2, H, Z * 2], c.wall, { rough: 0.7, kind: c.kind }); for (const s of SIDES) B.mesh([s * X, lo, -Z, s * X, lo, Z, s * X, hi, Z, s * X, lo, -Z, s * X, hi, Z, s * X, lo, -Z], c.wall, { rough: 0.7 })
  B.mesh([-X, lo, Z, X, lo, Z, X, hi, Z, -X, lo, Z, X, hi, Z, -X, hi, Z], c.wall, { rough: 0.7, kind: c.kind }); B.beam([0, top(1) + 0.3, Z + 1.3], [0, top(-1) + 0.05, -Z - 0.8], X * 2 + 1.4, 0.34, c.roof, { rough: 0.5 })
  B.beam([-down * (X + 0.9), foot - 1, -1.2], [-down * (X + 0.9), foot + H + 0.6, -1.2], 4.4, 4.4, c.wall, { round: 20, rough: 0.7 }); B.beam([-down * (X + 0.9), foot + H + 0.6, -1.2], [-down * (X + 0.9), foot + H + 0.9, -1.2], 4.8, 4.8, c.roof, { round: 20, rough: 0.5 })
  for (let i = 0; i < 5; i++) { const y = foot + 2.4 + i * 3.1; glazing(B, [-X + 0.5, y, Z + 0.16], [X - 0.5, y, Z + 0.16], 1.9, c.frame); B.box([down * (X + 0.05), y + 0.95, 0.5], [0.12, 1.8, 3.6], GLASS, pane) }
  for (const i of [0, 1]) {
    const y = foot + 3.6 + i * 3.1, z = 1.4 - i * 0.7, x0 = down * (X + 1.4), x1 = down * (X + 10.4), d = 3; B.beam([x0, y, z], [x1, y, z], 3, 2.9, '#c9ced2', { round: 14, rough: 0.45, metal: 0.35 })
    const m = (x0 + x1) / 2; B.box([m, y + 0.25, z + d / 2 - 0.02], [8.4, 1.3, 0.14], GLASS, pane); for (let k = 0; k <= 7; k++) B.box([x0 + ((x1 - x0) * (k + 0.2)) / 7.4, y + 0.25, z + d / 2 + 0.08], [0.09, 1.4, 0.1], c.frame, steel)
  }
  for (const k of [3, 9]) for (const z of [-0.6, 2.2]) B.beam([down * (X + k), foot - 7, z], [down * (X + k), foot + 2.4, z], 0.34, 0.34, '#59626b', steel); B.box([down * (X + 11), foot + 5.2, 1], [1.2, 6.8, 4], '#b9c0c5', { rough: 0.5, kind: 6 })
}
/** Dark tower with light window bands on thin legs and a long terrace in front. */
export function stilts({ B, design: { judgesClad: c }, accent }: HillSite, { foot, down }: Plot) {
  const y0 = foot + 6.6; for (const x of [-3.6, 0, 3.6]) for (const z of [-2.6, 2.8]) B.beam([x, foot - 5, z], [x, y0, z], 0.3, 0.3, '#aab2b8', { ...steel, round: 8 }); B.box([-down * 2, foot + 2.6, -1.4], [3.6, 9, 3.4], '#eceff1', { rough: 0.7, kind: 6 })
  for (let i = 0; i < 4; i++) {
    const y = y0 + i * 3.3, w = 9.6 - i * 0.55, d = 6.6 - i * 0.3, x = down * (0.9 - i * 0.5); B.box([x, y + 0.55, 0], [w, 1.35, d], c.wall, { rough: 0.75, kind: c.kind }); B.box([x, y + 2.95, 0], [w, 0.75, d], c.wall, { rough: 0.75, kind: c.kind })
    B.box([x, y + 1.9, 0], [w - 0.3, 1.4, d - 0.3], GLASS, pane); for (let k = 0; k <= 6; k++) B.box([x - w / 2 + 0.2 + ((w - 0.4) * k) / 6, y + 1.9, d / 2 - 0.1], [0.12, 1.4, 0.16], '#eceff1', { rough: 0.5 }); for (const h of [1.24, 2.56]) B.box([x, y + h, 0], [w + 0.08, 0.14, d + 0.08], '#eceff1', { rough: 0.5 })
  }
  flatRoof(B, { x: -down * 0.6, y: y0 + 13.4, z: 0, w: 8.6, d: 6.4 }, c.roof, accent); terrace(B, { x: down * 2.4, y: y0 + 0.05, z: 4.4, w: 13, d: 3 }); terrace(B, { x: down * 6.6, y: y0 + 3.4, z: 0, w: 3.4, d: 5 }); room(B, { x: down * 7, y: y0 - 3.4, z: -1, w: 4, d: 4.4, h: 3, glazed: 'front' }, c); wall(B, [-4.4, y0 - 0.4, -3.4], [4.4, y0 - 0.4, -3.4], 3.6, c)
  zigzag(B, { x: -down * 7.4, z: 0, foot: foot + 0.4, top: y0 + 10 }, 2.8)
}
