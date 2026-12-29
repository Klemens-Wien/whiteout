import type { VenueHill } from '../../../data/venues.ts'
import type { Hill } from '../../../sim/hill.ts'
import type { Builder, V3 } from '../Builder.ts'
import { landHalf, type PlacedHill } from '../geo.ts'
import type { HillDesign } from './designs.ts'
import type { Lane } from './lanes.ts'
import type { Veil } from './veil.ts'

/** snow = stands on the terrain itself and is set down on the drawn surface. */
export interface Seat { p: V3; yaw: number; s: number; snow?: true }
/** Lettering with the name of the place. */
export interface Sign { p: V3; w: number; yaw: number; upright?: true }
/** Everything the parts of a jumping hill share. Frame: origin = take-off edge, +z = flight direction, +x = athlete's left. */
export interface HillSite {
  p: PlacedHill; hill: Hill; spec: VenueHill; design: HillDesign; accent: string
  B: Builder; veil: Veil
  /** Side of the judges' tower: +1 = athlete's left. */
  side: 1 | -1
  main: boolean
  /** Does this hill carry the judges' tower, or does a neighbour share its own? */
  judges: boolean
  lane: Lane | null
  ground(x: number, z: number): number
  /** Is this place on a neighbouring hill or on a race loop that crosses the foot of the slope? */
  blocked(x: number, z: number, margin?: number): boolean
  /** Distance from the middle of the nearest race loop. Infinite while they jump. */
  loop(x: number, z: number): number
  seats: Seat[]; coaches: Seat[]; flags: { p: V3; h: number }[]; lamps: V3[]; signs: Sign[]
}
export interface Station { q: number; y: number; z: number; a: number }
export const SIDES = [1, -1] as const
/** Half width of the running surface and of the whole in-run deck. */
export const TRACK_HALF = 1.3
export const DECK_HALF = 2.62
/** The structure goes on behind the highest gate. */
export const BEYOND = 9

export const inrunTop = (site: HillSite) => site.hill.inrunLen + BEYOND
export const station = (site: HillSite, q: number): Station => { const r = site.hill.inrun(q); return { q, y: r.y, z: r.x, a: r.angle } }
export function stations(site: HillSite, from: number, to: number, step: number): Station[] {
  const n = Math.max(1, Math.round((to - from) / step)); return Array.from({ length: n + 1 }, (_, i) => station(site, from + ((to - from) * i) / n))
}
/** A line beside the in-run, `x` across and `h` above the running surface. */
export const beside = (list: Station[], x: number, h: number): V3[] => list.map((s) => [x, s.y + h, s.z])
export const edge = (site: HillSite, u: number, s: number, out: number): V3 => [s * (landHalf(site.p, u) + out), site.hill.landY(u), u]
export const mixV = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
