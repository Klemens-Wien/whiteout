import { landHalf } from '../geo.ts'
import { railing } from '../stands.ts'
import type { JudgesKind } from './designs.ts'
import { flatRoof, gableRoof, room, terrace, wingRoof, zigzag } from './rooms.ts'
import { crate, cube, perch, slant, wedge, slate, stilts } from './judgesReal.ts'
import { shingle } from './kulm.ts'
import { SIDES, type HillSite } from './site.ts'

/** Local frame of the tower: +z looks at the hill, x runs along the slope, `down` is the side of the valley. foot = ground, y = floor of the lowest storey. */
export interface Plot { foot: number; down: 1 | -1 }
const steel = { metal: 0.45, rough: 0.5 }

/** Storeys that step down the slope, wrapped in slats. */
function steps({ B, design: { judgesClad: c }, accent }: HillSite, { foot, down }: Plot) {
  B.box([0, foot + 1.2, -1], [9.4, 3.8, 7.6], '#b4b8bb', { rough: 0.9, kind: 2 })
  for (let i = 0; i < 4; i++) { const x = down * (2.4 - i * 1.55), y = foot + 3.3 + i * 3.35; room(B, { x, y, z: 0, w: 8.2, d: 6.4, h: 2.95, glazed: 'front' }, c); B.box([x, y + 1.5, 3.42], [8.6, 3.5, 0.12], c.frame, { rough: 0.5 }); B.box([x, y + 1.5, 3.5], [7.7, 2.5, 0.1], '#1a2835', { rough: 0.08, metal: 0.62, glow: 0.14 }); for (let k = -3; k <= 3; k++) B.box([x + k * 1.28, y + 1.5, 3.6], [0.08, 2.5, 0.14], c.frame, steel) }
  const x = down * (2.4 - 3 * 1.55), top = foot + 16.7; flatRoof(B, { x, y: top - 0.02, z: 0.2, w: 9.8, d: 8.4 }, c.roof, accent); terrace(B, { x: down * 3.6, y: foot + 13.4, z: -0.4, w: 3.4, d: 5 })
}
/** Glass front with projecting floor plates and vertical fins on a concrete base. */
function glass({ B, design: { judgesClad: c }, accent }: HillSite, { foot }: Plot) {
  B.box([0, foot + 1.4, -0.4], [10.4, 4.2, 7.2], '#b4b8bb', { rough: 0.9, kind: 2 })
  for (let i = 0; i < 4; i++) { const y = foot + 3.7 + i * 3.4; room(B, { x: 0, y, z: 0, w: 10, d: 6.6, h: 3, glazed: 'wrap' }, c); B.box([0, y - 0.18, 0.7], [11, 0.24, 8.2], c.frame, { rough: 0.45 }) }
  for (let k = -4; k <= 4; k++) B.box([k * 1.36, foot + 10.4, 4.5], [0.09, 13.6, 0.36], c.frame, { rough: 0.4 }); for (const s of SIDES) B.box([s * 5.3, foot + 10.4, -2.2], [0.5, 13.7, 2.6], c.wall, { rough: 0.8, kind: c.kind })
  const top = foot + 17.3; flatRoof(B, { x: 0, y: top, z: 0.8, w: 12, d: 10 }, c.roof, accent); railing(B, [[-5.6, top + 0.35, 5.4], [-2.8, top + 0.35, 5.4], [0, top + 0.35, 5.4], [2.8, top + 0.35, 5.4], [5.6, top + 0.35, 5.4]], 1.05)
}
/** Slender stem with glazed boxes that lean out over the slope. */
function cantilever({ B, design: { judgesClad: c }, accent }: HillSite, { foot }: Plot) {
  B.box([0, foot + 7, -1.6], [5.4, 16, 4.6], c.wall, { rough: 0.85, kind: c.kind }); B.box([-1.6, foot + 7, 0.76], [1.1, 13, 0.12], '#1a2835', { rough: 0.08, metal: 0.62, glow: 0.12 })
  for (const [i, w] of [[0, 8.4], [1, 9.6], [2, 8.4]] as const) { const y = foot + 6.6 + i * 3.7, z = 0.9 + i * 0.5; room(B, { x: 0, y, z, w, d: 6.2, h: 3.2, glazed: 'wrap' }, c); for (const s of SIDES) B.beam([s * 2.2, y - 2.4, 0.5], [s * 2.9, y - 0.3, z + 2.6], 0.24, 0.24, '#6b747c', steel) }
  flatRoof(B, { x: 0, y: foot + 17.4, z: 1.8, w: 10, d: 7.8 }, c.roof, accent)
}
/** Timber tower with galleries and a pitched roof. */
function chalet({ B, design: { judgesClad: c } }: HillSite, { foot }: Plot) {
  B.box([0, foot + 0.9, -0.2], [7.8, 3.4, 7], '#a9a59c', { rough: 0.9, kind: 2 })
  for (let i = 0; i < 4; i++) { const y = foot + 2.8 + i * 3.05; room(B, { x: 0, y, z: 0, w: 7.2, d: 6.2, h: 2.65, glazed: 'wrap' }, c); if (i > 0) { B.box([0, y - 0.1, 3.7], [8.4, 0.2, 1.5], c.wall, { rough: 0.9, kind: 1 }); railing(B, [[-4.1, y, 3.2], [-4.1, y, 4.4], [-1.4, y, 4.4], [1.4, y, 4.4], [4.1, y, 4.4], [4.1, y, 3.2]], 0.95, '#6d5540') } }
  gableRoof(B, { x: 0, y: foot + 14.8, z: 0.6, w: 7.4, d: 7.4 }, c.roof, c)
}
/** Concrete storeys that lean out one over the other, with ribbon windows. */
function ribbon({ B, design: { judgesClad: c } }: HillSite, { foot }: Plot) {
  B.box([0, foot + 1.3, -0.8], [8.6, 4.2, 5.6], c.wall, { rough: 0.88, kind: c.kind }); for (const s of SIDES) B.box([s * 4.5, foot + 9, -1.1], [0.5, 18.6, 5.4], c.wall, { rough: 0.88, kind: c.kind })
  for (let i = 0; i < 4; i++) { const y = foot + 3.6 + i * 3.35, z = 0.35 * i, w = 9.2; room(B, { x: 0, y, z: z - 0.3, w, d: 5.4, h: 3, glazed: 'front' }, c); B.box([0, y + 0.42, z + 2.5], [w + 0.3, 1.15, 0.24], c.wall, { rough: 0.86, kind: c.kind }) }
  wingRoof(B, { x: 0, y: foot + 17.1, z: 1, w: 11.4, d: 9 }, c.roof, c.frame)
}
const KINDS: Record<JudgesKind, (site: HillSite, plot: Plot) => void> = { steps, glass, cantilever, chalet, ribbon, slant, slate, stilts, cube, perch, crate, wedge, shingle }
/** Judges' tower beside the lower part of the landing slope, with its outside stair. */
export function buildJudges(site: HillSite) {
  if (!site.judges) return
  const { B, hill, side, p, design: { judgesAt: [share, out] } } = site, u = hill.xK * share, x = side * (landHalf(p, u) + out), near = Math.max(...[-5, 0, 5].map((d) => site.ground(x + side * 1.5, u + d))), foot = Math.max(near, hill.landY(u) - 7) - 1.2
  const low = Math.min(...[-6, 6].flatMap((d) => [-5, 5].map((o) => site.ground(x + o, u + d)))) - 1.5
  B.within([x, 0, u], Math.atan2(-side, -0.16), () => { const wood = site.design.judges === 'shingle', { wall, kind } = site.design.judgesClad; B.box([0, (foot + low) / 2 + 0.3, wood ? 0 : -0.9], [wood ? 7 : 8.4, foot - low + 0.6, wood ? 6.8 : 5.6], wood ? wall : '#aeb2b5', { rough: 0.9, kind: wood ? kind : 2 }); KINDS[site.design.judges](site, { foot, down: side }); if (site.design.judges !== 'shingle') zigzag(B, { x: 0, z: -5.6, foot: foot - 1, top: foot + 13.2 }, 3.6) })
}
