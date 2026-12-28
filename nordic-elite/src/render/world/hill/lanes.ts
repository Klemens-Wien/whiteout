import { landHalf, type PlacedHill, type VenueGeo } from '../geo.ts'
import { designOf, type HillDesign } from './designs.ts'

/** Strip beside a hill in which a lift runs. x across, from and to along the hill in its own frame. */
export interface Lane { p: PlacedHill; x: number; from: number; to: number; half: number }
/** Distance of the judges' tower that decides on which side of a hill there is room. */
export const JUDGES = 9.5

const local = (p: PlacedHill, wx: number, wz: number): [number, number] => { const dx = wx - p.x0, dz = wz - p.z0, co = p.cos ?? 1, si = p.sin ?? 0; return [dx * co - dz * si, dx * si + dz * co] }
export const outOf = (p: PlacedHill, x: number, z: number): [number, number] => { const co = p.cos ?? 1, si = p.sin ?? 0; return [p.x0 + x * co + z * si, p.z0 - x * si + z * co] }
/** Is a place next to hill `p` already on one of the others? */
export function onNeighbour(hills: PlacedHill[], p: PlacedHill, [x, z]: [number, number], margin = 5): boolean {
  const [wx, wz] = outOf(p, x, z)
  return hills.some((o) => {
    if (o === p) return false
    const [a, b] = local(o, wx, wz), half = b > -8 && b < 18 ? 15 : b > 0 ? landHalf(o, Math.min(b, o.hill.xEnd)) : 4
    return b > -o.topU - 5 && b < o.hill.xEnd + 8 && Math.abs(a) < half + margin
  })
}
/** Side of the judges: away from a neighbour, on single hills as the design says. */
export function towerSide(hills: PlacedHill[], p: PlacedHill, design: HillDesign): 1 | -1 {
  return onNeighbour(hills, p, [landHalf(p, p.hill.xK) + JUDGES, p.hill.xK * 0.76], 9) || (hills.length < 2 && design.judgesRight) ? -1 : 1
}
/** Does hill `p` carry the judges' tower itself? */
export const ownJudges = (hills: PlacedHill[], p: PlacedHill, design: HillDesign) => design.judgesOn === 'each' || p !== hills[0] || hills.length < 2
/** Where the lift of a hill runs, null without one or without room. */
export function liftLane(hills: PlacedHill[], p: PlacedHill, design: HillDesign): Lane | null {
  const { hill } = p, side = towerSide(hills, p, design), half = landHalf(p, hill.xK); if (design.lift === 'none' || design.lift === 'incline') return null
  if (design.lift === 'slope') { const x = side * (half + design.liftOut); return onNeighbour(hills, p, [x, hill.xK]) ? null : { p, x, from: hill.xU - 8, to: -4, half: 4 } }
  const x = (ownJudges(hills, p, design) ? [-side, side] : [side, -side]).map((s) => s * (half + 34)).find((at) => !onNeighbour(hills, p, [at, hill.xK]))
  return x === undefined ? null : { p, x, from: hill.xU + 6, to: hill.inrun(hill.inrunLen + 9).x + 4, half: 6.5 }
}
/** All lift lanes of a venue. The forest leaves them open. */
export const liftLanes = (geo: VenueGeo): Lane[] => geo.hills.map((p, i) => liftLane(geo.hills, p, designOf(geo.venue.id, p.spec.tower, i === 0))).filter((l) => !!l)
/** Distance of a place from the nearest lift lane, negative inside. */
export function laneDistance(lanes: Lane[], x: number, z: number): number {
  return Math.min(Infinity, ...lanes.map((l) => { const [a, b] = local(l.p, x, z); return b > l.from + 8 || b < l.to - 8 ? Infinity : Math.abs(a - l.x) - l.half }))
}
