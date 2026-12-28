import { clamp, lerp } from '../../../sim/math.ts'
import { CLEARED, type V3 } from '../Builder.ts'
import { railing } from '../stands.ts'
import type { Body } from './designs.ts'
import { DECK_HALF, SIDES, beside, inrunTop, mixV, station, stations, type HillSite, type Station } from './site.ts'
import { NET, PANE } from './veil.ts'

export const DEPTH: Record<Body, number> = { box: 1.9, truss: 3.1, trough: 0.6, timber: 1.2 }
const GRATING = '#9ba3aa', RAIL = '#c7cdd2', KERB = '#eef2f5'
const STAIR_IN = 1.52, STAIR_OUT = 2.44, TREAD = 0.32

/** Boards beside the running surface with a coloured cap and a row of lights that leads down to the table. */
function kerbs(site: HillSite, line: Station[]) {
  const { B } = site, at = line.map((s) => ({ p: [0, s.y, s.z] as V3 }))
  for (const s of SIDES) {
    B.sweep([[s * 1.31, -0.05], [s * 1.37, -0.05], [s * 1.37, 0.5], [s * 1.31, 0.5]], at, KERB, { rough: 0.35, kind: 6 })
    B.sweep([[s * 1.29, 0.5], [s * 1.4, 0.5], [s * 1.4, 0.55], [s * 1.29, 0.55]], at, site.accent, { rough: 0.4, glow: CLEARED })
  }
  for (let q = 1.5; q < site.hill.inrunLen; q += 3) { const t = station(site, q); for (const s of SIDES) B.box([s * 1.3, t.y + 0.36, t.z], [0.02, 0.05, 0.22], '#fff4dc', { glow: 0.9, rough: 0.4 }) }
}
/** Cleared steel steps where it is steep, a ribbed walkway near the table. */
function stairs(site: HillSite, s: 1 | -1) {
  const { B } = site, top = inrunTop(site), pts: number[] = [], quad = (a: V3, b: V3, c: V3, d: V3) => pts.push(...a, ...b, ...c, ...a, ...c, ...d), x0 = s * STAIR_IN, x1 = s * STAIR_OUT
  for (let q = 0.4; q < top;) {
    const a = station(site, q), dq = TREAD / Math.cos(a.a), b = station(site, q + dq), lift = 0.03
    if (s > 0) quad([x0, b.y + lift, a.z], [x1, b.y + lift, a.z], [x1, b.y + lift, b.z], [x0, b.y + lift, b.z]); else quad([x0, b.y + lift, a.z], [x0, b.y + lift, b.z], [x1, b.y + lift, b.z], [x1, b.y + lift, a.z])
    quad([x0, a.y + lift, a.z], [x1, a.y + lift, a.z], [x1, b.y + lift, a.z], [x0, b.y + lift, a.z]); q += dq
  }
  B.mesh(pts, GRATING, { rough: 0.55, metal: 0.45, glow: CLEARED })
}
/** Outer guard of the walkway: posts, hand rail and the filling typical of the place. */
function parapet(site: HillSite, s: 1 | -1) {
  const { B, veil, design: { parapet: fill } } = site, line = stations(site, 0.2, inrunTop(site), 2), at = line.map((t) => ({ p: [0, t.y, t.z] as V3 }))
  railing(B, beside(line, s * DECK_HALF, 0), 1.12, RAIL)
  if (fill.kind === 'glass') veil.band(beside(line, s * (DECK_HALF + 0.04), 0), 0.08, 1.05, { kind: PANE, color: fill.color })
  else if (fill.kind === 'net') veil.band(beside(line, s * (DECK_HALF + 0.04), 0), 0.05, 1.08, { kind: NET, color: fill.color })
  else B.sweep([[s * (DECK_HALF + 0.05), -0.55], [s * (DECK_HALF + 0.1), -0.55], [s * (DECK_HALF + 0.1), 0.98], [s * (DECK_HALF + 0.05), 0.98]], at, fill.color, { rough: 0.5, kind: fill.kind === 'slats' ? 5 : 6 })
}
/** Lattice girder on both sides of a thin deck, tied together below. */
function trussBody(site: HillSite, line: Station[]) {
  const { B, design: { skin } } = site, paint = { metal: 0.45, rough: 0.5 }, D = DEPTH.truss, panels = line.filter((_, i) => i % 2 === 0)
  for (let i = 0; i < panels.length - 1; i++) {
    const a = panels[i]!, b = panels[i + 1]!, dA = clamp(a.q * 0.5 + 0.5, 0.5, D), dB = clamp(b.q * 0.5 + 0.5, 0.5, D)
    for (const s of SIDES) {
      const x = s * 2.05; B.beam([x, a.y - 0.42, a.z], [x, b.y - 0.42, b.z], 0.24, 0.24, skin, paint); B.beam([x * 0.72, a.y - dA, a.z], [x * 0.72, b.y - dB, b.z], 0.26, 0.26, skin, { ...paint, round: 8 })
      B.beam([x * 0.72, a.y - dA, a.z], [x, a.y - 0.42, a.z], 0.13, 0.13, skin, paint); B.beam(i % 2 ? [x * 0.72, a.y - dA, a.z] : [x, a.y - 0.42, a.z], i % 2 ? [x, b.y - 0.42, b.z] : [x * 0.72, b.y - dB, b.z], 0.15, 0.15, skin, paint)
    }
    B.beam([-1.47, a.y - dA, a.z], [1.47, a.y - dA, a.z], 0.13, 0.13, skin, paint); B.beam([(i % 2 ? -1 : 1) * 1.47, a.y - dA, a.z], [(i % 2 ? 1 : -1) * 1.47, b.y - dB, b.z], 0.09, 0.09, skin, paint)
    B.beam([-2.5, a.y - 0.3, a.z], [2.5, a.y - 0.3, a.z], 0.16, 0.2, skin, paint)
  }
}
/** Concrete walls on the slope that hold the in-run like a channel. */
function troughBody(site: HillSite, line: Station[]) {
  const { B, design: { skin } } = site, pts: number[] = []
  for (const s of SIDES) for (let i = 0; i < line.length - 1; i++) {
    const a = line[i]!, b = line[i + 1]!, x = s * DECK_HALF, foot = (t: Station) => Math.min(t.y - 0.7, site.ground(x * 1.3, t.z) - 0.8), out = s * (DECK_HALF + 0.35), fa = foot(a), fb = foot(b)
    pts.push(x, a.y - 0.1, a.z, out, fa, a.z, x, b.y - 0.1, b.z, x, b.y - 0.1, b.z, out, fa, a.z, out, fb, b.z)
  }
  B.mesh(pts, skin, { rough: 0.9, kind: 2 })
}
function body(site: HillSite, line: Station[]) {
  const { B, design } = site, d = DEPTH[design.body], at = line.map((s) => ({ p: [0, s.y, s.z] as V3, sy: lerp(0.6, 1, clamp(s.q / 22, 0, 1)) })), W = DECK_HALF
  B.sweep([[-W, -0.02], [W, -0.02], [W, -0.28], [-W, -0.28]], at, design.body === 'truss' ? '#a5acb3' : design.skin, { rough: 0.85, kind: design.body === 'truss' ? 6 : 2 })
  if (design.body === 'truss') trussBody(site, line)
  else if (design.body === 'trough') troughBody(site, line)
  else if (design.body === 'box') B.sweep([[-1.95, -0.28], [1.95, -0.28], [1.35, -d], [-1.35, -d]], at, design.skin, { rough: 0.86, kind: 2 })
  else for (const s of SIDES) B.sweep([[s * 1.3, -0.28], [s * 1.7, -0.28], [s * 1.7, -d], [s * 1.3, -d]], at, design.skin, { rough: 0.95, kind: 1 })
}
/** The in-run from the table to the platform on top. */
export function buildInrun(site: HillSite) {
  const line = [...stations(site, 0, 45, 1.5), ...stations(site, 45, inrunTop(site), 2.5).slice(1)]
  body(site, line); kerbs(site, line); for (const s of SIDES) { stairs(site, s); parapet(site, s) }
}

type Pier = (site: HillSite, t: Station, foot: number) => void
const steel = { metal: 0.45, rough: 0.5 }
const PIERS: Record<HillSite['design']['piers'], Pier> = {
  blade: ({ B, design }, t, foot) => {
    const head = t.y - DEPTH.box, wide = 1.5 + (head - foot) * 0.035, thick = 0.55 + (head - foot) * 0.012, c = design.pierColor
    const ring = (y: number, w: number, d: number, z: number): V3[] => [[-w, y, z - d * 0.55], [-w * 0.8, y, z - d], [w * 0.8, y, z - d], [w, y, z - d * 0.55], [w, y, z + d * 0.55], [w * 0.8, y, z + d], [-w * 0.8, y, z + d], [-w, y, z + d * 0.55]]
    loft(B, [ring(foot, wide, thick, t.z - 0.8), ring(lerp(foot, head, 0.86), 1.25, 0.55, t.z), ring(head + 0.25, 1.85, 0.62, t.z)], c)
  },
  columns: ({ B, design }, t, foot) => {
    const head = t.y - DEPTH[design.body], c = design.pierColor
    for (const s of SIDES) { B.beam([s * (1.25 + (head - foot) * 0.012), foot, t.z], [s * 1.25, head, t.z], 0.95, 0.95, c, { round: 16, rough: 0.86, kind: 2 }); B.box([s * (1.25 + (head - foot) * 0.012), foot + 0.9, t.z], [1.9, 1.2, 1.9], c, { rough: 0.9, kind: 2 }) }
    B.box([0, head - 0.35, t.z], [4.3, 0.9, 1.25], c, { rough: 0.86, kind: 2 }); if (head - foot > 14) B.box([0, lerp(foot, head, 0.52), t.z], [2.6, 0.8, 0.6], c, { rough: 0.86, kind: 2 })
  },
  vee: ({ B, design }, t, foot) => {
    const head = t.y - DEPTH[design.body] + 0.2, c = design.pierColor, lean = Math.min(5, (head - foot) * 0.24)
    for (const s of SIDES) { B.box([s * 1.2, foot + 0.8, t.z], [1.5, 1.6, 1.5], '#b4b8bb', { rough: 0.9, kind: 2 }); for (const f of SIDES) B.beam([s * 1.2, foot + 1.2, t.z], [s * 1.5, head + f * lean * Math.tan(t.a) * -1, t.z + f * lean], 0.42, 0.42, c, { ...steel, round: 12, taper: 0.8 }) }
    B.beam([-1.5, head, t.z], [1.5, head, t.z], 0.2, 0.2, c, steel)
  },
  lattice: ({ B, design }, t, foot) => {
    const head = t.y - DEPTH[design.body] + 0.1, c = design.pierColor, spread = 1.5 + (head - foot) * 0.075
    for (const s of SIDES) { B.box([s * spread, foot + 0.6, t.z], [2.2, 1.6, 2.2], '#aeb2b5', { rough: 0.9, kind: 2 }); B.truss([s * spread, foot + 1, t.z], [s * 1.5, head, t.z], 1.25, c, 0, 0.17) }
    for (let y = foot + 7; y < head - 3; y += 7) { const w = lerp(spread, 1.5, (y - foot) / (head - foot)), w2 = lerp(spread, 1.5, Math.min(1, (y + 7 - foot) / (head - foot))); B.beam([-w, y, t.z], [w, y, t.z], 0.18, 0.18, c, steel); if (y + 7 < head) { B.beam([-w, y, t.z], [w2, y + 7, t.z], 0.1, 0.1, c, steel); B.beam([w, y, t.z], [-w2, y + 7, t.z], 0.1, 0.1, c, steel) } }
  },
  frame: ({ B, design }, t, foot) => {
    const head = t.y - DEPTH[design.body] + 0.15, c = design.pierColor, spread = 1.9 + (head - foot) * 0.11, wood = design.body === 'timber', paint = wood ? { rough: 0.95, kind: 1 } : steel, leg = wood ? 0.42 : 0.46
    for (const s of SIDES) { B.box([s * spread, foot + 0.5, t.z], [1.3, 1.4, 1.3], '#aeb2b5', { rough: 0.9, kind: 2 }); B.beam([s * spread, foot + 0.8, t.z], [s * 1.55, head, t.z], leg, leg * 0.8, c, paint) }
    B.beam([-2.1, head, t.z], [2.1, head, t.z], 0.4, 0.4, c, paint)
    for (let y = foot + 5; y < head - 2; y += 6) { const w = lerp(spread, 1.55, (y - foot) / (head - foot)), up = Math.min(head, y + 6), w2 = lerp(spread, 1.55, (up - foot) / (head - foot)); B.beam([-w, y, t.z], [w, y, t.z], leg * 0.6, leg * 0.6, c, paint); B.beam([-w, y, t.z], [w2, up, t.z], 0.07, 0.07, c, paint); B.beam([w, y, t.z], [-w2, up, t.z], 0.07, 0.07, c, paint) }
  },
}
/** Skin between rings of equal size. */
export function loft(B: HillSite['B'], rings: V3[][], color: string, paint: Parameters<HillSite['B']['mesh']>[2] = { rough: 0.86, kind: 2 }) {
  const pts: number[] = []
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < rings[r]!.length; i++) { const n = (i + 1) % rings[r]!.length, a = rings[r]![i]!, b = rings[r]![n]!, c = rings[r + 1]![n]!, d = rings[r + 1]![i]!; pts.push(...a, ...c, ...b, ...a, ...d, ...c) }
  const top = rings.at(-1)!; for (let i = 1; i < top.length - 1; i++) pts.push(...top[0]!, ...top[i + 1]!, ...top[i]!)
  B.mesh(pts, color, paint)
}
/** Supports wherever the deck stands clear of the ground. */
export function buildPiers(site: HillSite) {
  const { design } = site, top = inrunTop(site)
  for (const f of design.pierAt) { const t = station(site, top * f), foot = Math.min(...[-1.5, 0, 1.5].map((x) => site.ground(x, t.z))) - 1; if (t.y - DEPTH[design.body] - foot > 3) PIERS[design.piers](site, t, foot) }
}
/** Rail and cabin of the inclined lift beside the in-run. */
export function buildIncline(site: HillSite) {
  if (site.design.lift !== 'incline') return
  const { B } = site, s = -site.side as 1 | -1, line = stations(site, 16, inrunTop(site) - 3, 3), x = s * (DECK_HALF + 1.5)
  for (const dx of [-0.55, 0.55]) for (let i = 0; i < line.length - 1; i++) B.beam([x + dx, line[i]!.y - 0.9, line[i]!.z], [x + dx, line[i + 1]!.y - 0.9, line[i + 1]!.z], 0.14, 0.3, '#5f6971', steel)
  for (const t of line) { B.beam([x - 0.7, t.y - 1.1, t.z], [x + 0.7, t.y - 1.1, t.z], 0.12, 0.12, '#5f6971', steel); B.beam([s * DECK_HALF, t.y - 0.5, t.z], [x, t.y - 1.1, t.z], 0.12, 0.12, '#5f6971', steel) }
  const c = mixV([x, line[0]!.y, line[0]!.z], [x, line.at(-1)!.y, line.at(-1)!.z], 0.62), at = station(site, lerp(16, inrunTop(site) - 3, 0.62)); c[1] = at.y; c[2] = at.z
  B.box([x, at.y + 0.85, at.z], [1.6, 2.3, 2.5], '#16232f', { rough: 0.1, metal: 0.6, glow: 0.1 }); for (const y of [-0.35, 2.05]) B.box([x, at.y + y, at.z], [1.72, 0.18, 2.62], site.accent, { rough: 0.4 }); B.box([x, at.y - 0.65, at.z], [1.3, 0.5, 2.2], '#3a4249', steel)
}
