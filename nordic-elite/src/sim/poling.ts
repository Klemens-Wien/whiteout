import { clamp, lerp } from './math.ts'
import type { PushQuality, Stroke, StrokeAssist } from './stroke.ts'

/**
 * Scheme "poles": the legs skate by themselves at the chosen effort, the player plants the poles on that beat.
 * The beat follows the player a little, so a hand that is slightly fast or slow keeps its own rhythm.
 */
const BEAT_FOLLOWS = 0.5
const PERFECT = { narrow: 0.055, wide: 0.115 }
const GOOD = { narrow: 0.15, wide: 0.25 }
const DEPTH: Record<PushQuality, number> = { none: 0, perfect: 1, good: 0.8, off: 0.35, hasty: 0.25 }
const CARRIED_DEPTH = 0.82
/** Thrust and effort without any pole plant. Good plants bring far more thrust than they cost. */
const THRUST = { legs: 0.65, full: 0.95 }, COST = { legs: 0.84, full: 1 }

/** Strokes per natural stroke length for an effort 0..1: race pace 1, sprint 1.5. */
export function tempoOf(pace: number): number {
  if (pace <= 0.56) return lerp(0.8, 1, clamp(pace / 0.56, 0, 1))
  if (pace <= 0.78) return lerp(1, 1.25, (pace - 0.56) / 0.22)
  return lerp(1.25, 1.5, Math.min(1, (pace - 0.78) / 0.22))
}
export const poleThrust = (stroke: Stroke, rhythm: number) => lerp(THRUST.legs, THRUST.full, stroke.depth) * (1 + rhythm * (rhythm > 0 ? 0.07 : 0.09))
export const poleCost = (stroke: Stroke) => lerp(COST.legs, COST.full, stroke.depth)

function nextBeat(stroke: Stroke, late: number) {
  stroke.since = late; stroke.pushed = true
  if (stroke.previous > 0) { stroke.previous = 0; return }
  stroke.carried++
}
function plant(stroke: Stroke, window: number): PushQuality {
  const early = stroke.length - stroke.since, late = stroke.since, share = Math.min(early, late) / stroke.length
  const used = stroke.previous > 0 && late < early
  if (used || share > lerp(GOOD.narrow, GOOD.wide, window)) return late < stroke.length / 2 ? 'off' : 'hasty'
  if (early < late) nextBeat(stroke, 0)
  else stroke.since -= late * BEAT_FOLLOWS
  stroke.previous = stroke.length; stroke.carried = 0
  return share < lerp(PERFECT.narrow, PERFECT.wide, window) ? 'perfect' : 'good'
}

/** One step. `previous` marks that the pole plant of the current beat is done, `depth` how well it went. */
export function stepPoles(stroke: Stroke, push: { down: boolean; pace: number; allowed: boolean }, natural: number, assist: StrokeAssist, dt: number): PushQuality {
  const pressed = push.down && !stroke.held
  stroke.held = push.down; stroke.pushed = false
  stroke.length += (natural / tempoOf(push.pace) - stroke.length) * Math.min(1, dt * 4)
  if (!push.allowed) { stroke.since = Math.min(stroke.since + dt, stroke.length * 0.9); stroke.depth += (CARRIED_DEPTH - stroke.depth) * Math.min(1, dt); return 'none' }
  stroke.since = Math.min(stroke.since, stroke.length) + dt
  const verdict = pressed ? plant(stroke, assist.window) : 'none'
  if (stroke.since >= stroke.length) nextBeat(stroke, stroke.since - stroke.length)
  const target = verdict !== 'none' ? DEPTH[verdict] : null
  if (target !== null) stroke.depth = lerp(stroke.depth, target, verdict === 'perfect' ? 0.75 : 0.6)
  else if (stroke.pushed && stroke.carried > 1) stroke.depth = stroke.carried - 1 <= assist.carry ? lerp(stroke.depth, CARRIED_DEPTH, 0.5) : stroke.depth * 0.35
  return verdict
}
