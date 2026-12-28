import type { Venue } from '../data/venues.ts'
import { buildCourse, type Course } from '../sim/course.ts'
import { buildHill } from '../sim/hill.ts'

const loops = new Map<string, Course>()
export function loopOf(venue: Venue): Course {
  let loop = loops.get(venue.id)
  if (!loop) { loop = buildCourse(venue.courses[0]!); loops.set(venue.id, loop) }
  return loop
}

interface Box { width: number; height: number; pad: number }
/** Scales points into the box, keeps the proportions and returns an SVG path. */
function fitPath(points: [number, number][], box: Box, closed: boolean): string {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), left = Math.min(...xs), top = Math.min(...ys)
  const spanX = Math.max(...xs) - left, spanY = Math.max(...ys) - top, scale = Math.min((box.width - 2 * box.pad) / spanX, (box.height - 2 * box.pad) / spanY)
  const shiftX = (box.width - spanX * scale) / 2, shiftY = (box.height - spanY * scale) / 2
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${(shiftX + (x - left) * scale).toFixed(1)} ${(shiftY + (y - top) * scale).toFixed(1)}`).join('') + (closed ? 'Z' : '')
}
const every = (count: number, take: (i: number) => [number, number]) => Array.from({ length: count + 1 }, (_, i) => take(i))

/** Outline of the race loop from above, drawn from the same data the race uses. */
export function LoopSketch({ venue, width = 150, height = 96 }: { venue: Venue; width?: number; height?: number }) {
  const loop = loopOf(venue), points = every(120, (i) => { const at = Math.floor((i / 121) * loop.n); return [loop.x[at]!, loop.z[at]!] })
  return <svg className="sketch" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Streckenplan ${loop.spec.name}`}><path d={fitPath(points, { width, height, pad: 8 }, true)} /></svg>
}
/** Side view of the hill from the top gate to the out-run. */
export function HillSketch({ venue, index = 0, width = 150, height = 96 }: { venue: Venue; index?: number; width?: number; height?: number }) {
  const hill = buildHill(venue.hills[index]!), end = hill.xU + 30
  const inrun = every(24, (i) => { const at = hill.inrun(hill.inrunLen * (1 - i / 24)); return [at.x, -at.y] })
  const points = [...inrun, ...every(60, (i) => { const x = (end * i) / 60; return [x, -hill.landY(x)] })]
  return <svg className="sketch" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Seitenansicht ${hill.spec.name}`}><path d={fitPath(points, { width, height, pad: 8 }, false)} /></svg>
}
