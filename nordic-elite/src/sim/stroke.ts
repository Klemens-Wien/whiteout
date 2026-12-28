import { clamp, lerp, smooth, smoothstep } from './math.ts'

/** Reads the pushes of a human skier. Rules and reasons: docs/CONTROLS.md. */
export type PushScheme = 'beat' | 'stroke' | 'load' | 'poles'
export type PushQuality = 'none' | 'perfect' | 'good' | 'off' | 'hasty'

export interface StrokeAssist {
  window: number   // 0 = narrow, 1 = wide tolerance for the rhythm
  carry: number    // strokes the athlete continues alone after the last push
}
export interface Stroke {
  since: number     // seconds since the last push-off
  previous: number  // length of the last player-made stroke, 0 = none
  length: number    // smoothed stroke length
  held: boolean
  load: number      // seconds the push has been charged (scheme "load")
  depth: number     // 0..1 quality of the last charge
  carried: number   // automatic strokes since the last push of the player
  gap: number       // length of the last automatic stroke
  pushed: boolean   // a push-off happened in this step
}

/** Before this share of the natural stroke the weight is not back on the ski, so the push does not fire. */
const HASTY = 0.55
const RESTART = 2.2
/** An automatic stroke waits this long, measured in stroke lengths, so that it never overtakes a slightly late push. */
const PATIENCE = 1.35
const FULL_LOAD = 0.42

export const newStroke = (): Stroke => ({ since: 9, previous: 0, length: 1, held: false, load: 0, depth: 1, carried: 0, gap: 0, pushed: false })

/** Stroke length in seconds that matches race pace on this gradient. */
export function naturalLength(grade: number): number {
  if (grade <= -0.02) return 1.25
  if (grade <= 0) return lerp(1.25, 1.15, (grade + 0.02) / 0.02)
  if (grade <= 0.05) return lerp(1.15, 0.98, grade / 0.05)
  return lerp(0.98, 0.855, Math.min(1, (grade - 0.05) / 0.05))
}

/** Pace 0..1 that belongs to a stroke length: natural = race pace, two thirds of it = sprint. */
export function paceOf(stroke: Stroke, natural: number): number {
  const q = natural / stroke.length
  if (q <= 1) return lerp(0, 0.56, clamp((q - 0.4) / 0.6, 0, 1))
  if (q <= 1.25) return lerp(0.56, 0.78, (q - 1) / 0.25)
  return lerp(0.78, 1, Math.min(1, (q - 1.25) / 0.25))
}

/** Share of the power that is on the ski: long gaps between pushes and a missing next push fade it out. */
export function drive(stroke: Stroke, natural: number): number {
  const sparse = Math.min(1, natural / stroke.length / 0.7)
  const waiting = 1 - smoothstep(1.5, 2.1, stroke.since / stroke.length)
  return sparse * waiting * lerp(0.7, 1.03, stroke.depth)
}

/** Thrust over one stroke, mean 1: the push accelerates, the glide does not. */
export const pulse = (phase: number) => (phase < 0.4 ? 1.45 : 0.7)

export const strokePhase = (stroke: Stroke) => Math.min(0.97, stroke.since / stroke.length)

function fired(stroke: Stroke, down: boolean, scheme: PushScheme, natural: number, dt: number): boolean {
  const pressed = down && !stroke.held, released = !down && stroke.held
  stroke.held = down
  if (scheme !== 'load') { if (pressed) stroke.depth = 1; return pressed }
  if (down) { stroke.load += dt; return false }
  if (!released || stroke.load < 0.05) { stroke.load = 0; return false }
  const charge = stroke.load / (FULL_LOAD * natural)
  stroke.depth = charge <= 1 ? smooth(charge) : 1 - 0.7 * smoothstep(1.35, 2.2, charge)
  stroke.load = 0
  return true
}

function judge(stroke: Stroke, natural: number, window: number): PushQuality {
  if (stroke.since < HASTY * natural) return 'hasty'
  if (stroke.previous === 0 || stroke.since > RESTART * natural) return 'good'
  const deviation = Math.abs(stroke.since - stroke.length) / stroke.length
  if (deviation < lerp(0.055, 0.12, window)) return 'perfect'
  return deviation < lerp(0.13, 0.26, window) ? 'good' : 'off'
}

function beginStroke(stroke: Stroke, natural: number) {
  const restarted = stroke.previous === 0 || stroke.since > RESTART * natural
  const length = restarted ? natural : clamp(stroke.since, HASTY * natural, RESTART * natural)
  stroke.length = restarted ? length : lerp(stroke.length, length, 0.6)
  stroke.previous = length
  stroke.since = 0; stroke.pushed = true; stroke.carried = 0
}

/** The player pushed just after an automatic stroke: it counts as the player's own, slower one. */
function joinAutomatic(stroke: Stroke, natural: number): PushQuality {
  const length = clamp(stroke.gap + stroke.since, natural, RESTART * natural)
  stroke.length = lerp(stroke.length, length, 0.6); stroke.previous = length; stroke.carried = 0
  return 'good'
}

/** One step. Returns the verdict of a push made by the player in this step, otherwise "none". */
export function stepStroke(stroke: Stroke, push: { down: boolean; scheme: PushScheme; allowed: boolean }, natural: number, assist: StrokeAssist, dt: number): PushQuality {
  stroke.pushed = false; stroke.since += dt
  const fire = fired(stroke, push.down, push.scheme, natural, dt)
  if (fire && push.allowed) {
    if (stroke.carried > 0 && stroke.since < HASTY * natural) return joinAutomatic(stroke, natural)
    const verdict = judge(stroke, natural, assist.window)
    if (verdict !== 'hasty') beginStroke(stroke, natural)
    return verdict
  }
  if (push.allowed && stroke.previous > 0 && stroke.carried < assist.carry && stroke.since >= stroke.length * PATIENCE) {
    stroke.gap = stroke.since; stroke.length = lerp(stroke.length, natural * 1.1, 0.5)
    stroke.carried++; stroke.since = 0; stroke.pushed = true
  }
  return 'none'
}
