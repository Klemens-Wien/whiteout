import type { VenueHill } from '../../data/venues.ts'
import { buildHill, type Hill } from '../../sim/hill.ts'

/** Every profile uses the same metres per pixel, so a flying hill towers over a normal hill. */
const SPAN = { left: 158, right: 300, up: 66, down: 140 }
const BOX = { width: 320, height: 144 }
const SCALE = Math.min(BOX.width / (SPAN.left + SPAN.right), BOX.height / (SPAN.up + SPAN.down))
const at = (x: number, y: number) => `${((x + SPAN.left) * SCALE).toFixed(1)} ${((SPAN.up - y) * SCALE).toFixed(1)}`
const path = (points: [number, number][]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${at(x, y)}`).join('')

const inrunOf = (hill: Hill) => Array.from({ length: 25 }, (_, i): [number, number] => { const p = hill.inrun(hill.inrunLen * (1 - i / 24)); return [p.x, p.y] })
const slopeOf = (hill: Hill, from: number, to: number) => Array.from({ length: 41 }, (_, i): [number, number] => { const x = from + ((to - from) * i) / 40; return [x, hill.landY(x)] })

/** Side view with the K-point in blue and the hill size in red. */
export function HillProfile({ spec }: { spec: VenueHill }) {
  const hill = buildHill(spec), end = Math.min(SPAN.right, hill.xU + 48), tick = (x: number) => `M${at(x, hill.landY(x) + 7)}L${at(x, hill.landY(x) - 7)}`
  return <svg className="hprof" viewBox={`0 0 ${BOX.width} ${BOX.height}`} role="img" aria-label={`Profil ${spec.name}, K-Punkt ${spec.k} Meter, Hillsize ${spec.hs} Meter`}>
    <path className="fill" d={`${path([...inrunOf(hill), ...slopeOf(hill, 0, end)])}L${at(end, -SPAN.down)}L${at(-SPAN.left, -SPAN.down)}Z`} />
    <path className="line" d={path(inrunOf(hill))} /><path className="line" d={path(slopeOf(hill, 0, end))} />
    <path className="land" d={path(slopeOf(hill, hill.xK, hill.xL))} /><path className="k" d={tick(hill.xK)} /><path className="hs" d={tick(hill.xL)} />
  </svg>
}
