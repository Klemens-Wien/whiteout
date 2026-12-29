import type { Racer } from '../sim/race.ts'
import { damp } from '../sim/math.ts'

export interface Waiting { r: Racer; /** Metres beside the place that the simulation gives: along the trail and across. */ wait: { s: number; d: number } }
const LANES = 3, GAP = 2.1, FIRST = 1.9
const soonest = (a: Waiting, b: Waiting) => a.r.spec.startAt - b.r.spec.startAt || a.r.index - b.r.index

/** Until their time comes athletes stand along the sides of the start area, each on one side for good. The next three step up to the line. */
export function queueUp(all: Waiting[], half: number, dt: number) {
  const order = [...all].sort(soonest), first = order.findIndex((a) => !a.r.started), massed = order[0]?.r.spec.startAt === order.at(-1)?.r.spec.startAt, rows = [0, 0]
  order.forEach((a, k) => {
    let s = 0, d = 0
    if (!massed && first >= 0 && k >= first + LANES) { const side = k % 2, row = rows[side]!++; s = -FIRST - row * GAP; d = (side ? 1 : -1) * (half - 0.35 - 0.35 * (row % 2)) - a.r.d }
    const rate = a.r.started ? 1.3 : 1.7; a.wait.s = dt ? damp(a.wait.s, s, rate, dt) : s; a.wait.d = dt ? damp(a.wait.d, d, rate, dt) : d
  })
}
