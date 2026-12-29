import { JUMP_DT, TAKEOFF_TIME, TELEMARK_TIME, newJump, startJump, stepJump, timeToGround, type JumpEnv, type JumperParams, type JumpInput, type JumpPilot, type JumpState } from './jump.ts'
import { clamp } from './math.ts'
import { quantJump, type JumpTape } from './replay.ts'

/** Lean with the most points. Scan over 0 to 0.3: best at 0 on K90 and K120, at 0.1 on K200, see docs/TRAINING.md. */
const LEAN = 0.04
/** Head start on the moment when the leg stretch has to begin: the inputs only count from the next step on. */
const EARLY = 0.004
const LANDING_EARLY = 0.12
const LONGEST = 120 * 45

/** Jumps without human error: right in the balance, on the edge and in the telemark. Shows and measures what a jump could have been. */
export function makeCoach(env: JumpEnv): JumpPilot {
  let land: JumpInput['land'] = 'none'
  return { control(s) {
    const lean = s.phase === 'flight' ? LEAN : 0
    if (s.phase === 'flight' && land === 'none' && s.t > 0.85 && timeToGround(s, env.hill) < TELEMARK_TIME + LANDING_EARLY) land = 'telemark'
    return { x: clamp(-2.4 * s.r - 0.9 * s.rd, -1, 1), y: clamp(-2.4 * (s.p - lean) - 0.9 * s.pd, -1, 1), jump: s.phase === 'inrun' && s.dist / Math.max(1, s.v) <= TAKEOFF_TIME + EARLY, land }
  } }
}

/** Part of the jump that is practised. The coach skis or flies up to it. */
export type JumpFocus = 'full' | 'table' | 'air' | 'landing'
/** Seconds: `lead` of coach flight that is seen, `before` the event at which the player takes over. */
const HANDOVER: Record<Exclude<JumpFocus, 'full'>, { event: 'edge' | 'land'; lead: number; before: number }> = {
  table: { event: 'edge', lead: 1.2, before: 2.6 }, air: { event: 'edge', lead: 1.6, before: -0.35 }, landing: { event: 'land', lead: 1.2, before: 2.4 },
}
/** Clock of the jump at which the picture starts and at which the player takes over. */
export function handover(env: JumpEnv, params: JumperParams, focus: Exclude<JumpFocus, 'full'>): { from: number; until: number } {
  const coach = makeCoach(env), s = newJump(env), { event, lead, before } = HANDOVER[focus]; let edge = 0
  startJump(s)
  for (let i = 0; i < LONGEST && s.phase !== 'outrun'; i++) { stepJump(s, quantJump(coach.control(s)), env, params); if (!edge && s.phase === 'flight') edge = s.clock }
  const until = (event === 'edge' ? edge : s.clock) - before
  return { from: Math.max(0, until - lead), until }
}

/** Metres lost per part of the jump, in the order in which it happened. */
export interface JumpLosses { inrun: number; takeoff: number; flight: number; landing: number }
export interface JumpReview {
  ideal: number            // metres the coach reaches with this athlete, gate and wind
  lost: JumpLosses
  speed: number            // km/h at the edge
  speedLost: number        // km/h to the coach
  crouch: number           // share of the in-run in the deep position, 0..1
  timing: number           // s, + early / - late
  lean: number             // mean in the air, + forward
  sway: number             // spread sideways in the air
  landing: number          // s, + set early / - set late; NaN without a telemark or parallel
}

interface Moment { press: number; air: number; land: number; steps: number }
/** Plays the recorded inputs up to `steps`, then the coach takes over. */
function finish(env: JumpEnv, params: JumperParams, tape: JumpTape, steps: number): JumpState {
  const read = tape.reader(), s = newJump(env); let coach: JumpPilot | null = null
  startJump(s)
  for (let i = 0; i < LONGEST && s.phase !== 'done' && s.phase !== 'outrun'; i++) {
    if (i >= steps) coach ??= makeCoach(env)
    stepJump(s, coach ? quantJump(coach.control(s)) : read(), env, params)
  }
  return s
}
/** Goes through the recorded jump once and notes its turning points and how the athlete stood. */
function walk(env: JumpEnv, params: JumperParams, tape: JumpTape) {
  const read = tape.reader(), s = newJump(env), at: Moment = { press: -1, air: -1, land: -1, steps: 0 }; let low = 0, run = 0, lean = 0, sway = 0, air = 0
  startJump(s)
  for (let i = 0; i < tape.steps && s.phase !== 'done' && s.phase !== 'outrun'; i++) {
    const input = read(), due = s.phase === 'inrun' && s.dist / Math.max(1, s.v) <= TAKEOFF_TIME + 0.03
    if (at.press < 0 && (input.jump || due)) at.press = i
    if (s.phase === 'inrun' && !s.pressed) { run++; if (s.rise < 0.35) low++ }
    if (s.phase === 'flight' && s.t > 0.35 && s.mode === 'none') { air++; lean += s.p; sway += s.r * s.r }
    stepJump(s, input, env, params); at.steps = i + 1
    if (at.air < 0 && s.phase === 'flight') at.air = i + 1
    if (at.land < 0 && s.mode !== 'none') at.land = i
  }
  return { state: s, at, crouch: run ? low / run : 1, lean: air ? lean / air : 0, sway: air ? Math.sqrt(sway / air) : 0 }
}
/** Compares a jump with the same jump finished by the coach from the table, from the edge and from the landing on. */
export function reviewJump(env: JumpEnv, params: JumperParams, tape: JumpTape): JumpReview {
  const own = walk(env, params, tape), { at, state } = own, until = (steps: number) => finish(env, params, tape, steps)
  const coach = until(0), table = until(Math.max(0, at.press)), edge = until(at.air < 0 ? at.steps : at.air + Math.round(0.1 / JUMP_DT)), landing = until(at.land < 0 ? Math.max(0, at.steps - 1) : at.land)
  const metres = (a: JumpState, b: JumpState) => Math.max(-9, a.distance - b.distance)
  return {
    ideal: coach.distance, lost: { inrun: metres(coach, table), takeoff: metres(table, edge), flight: metres(edge, landing), landing: metres(landing, state) },
    speed: state.takeoffV * 3.6, speedLost: Math.max(0, (coach.takeoffV - state.takeoffV) * 3.6), crouch: own.crouch, timing: state.pressErr, lean: own.lean, sway: own.sway,
    landing: state.mode === 'none' ? NaN : state.prep - TELEMARK_TIME - LANDING_EARLY,
  }
}
