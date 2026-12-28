import type { JumpInput, JumpState, LandMode } from '../sim/jump.ts'
import type { Controls } from './controls.ts'

export interface JumpIntentOptions { takeoff: 'release' | 'tap'; autoJump: boolean; autoLand: boolean; holdLanding: boolean }
/** Seconds until the ideal moment of take-off and landing, negative once it has passed. */
export interface JumpCue { takeoff: number; landing: number }

/** A release earlier than this is a slip: the athlete rises, the jump stays available. */
export const TAKEOFF_ARMED = 1.2
const EARLIEST_LANDING = 0.8
const AUTO_DELAY = { jump: -0.07, land: -0.06 }

/** Turns the state of the controls into the input of the jump simulation. One instance per jump. */
export class JumpIntent {
  private wasDown: boolean; private wasSecond = false
  private jumped = false; private land: LandMode = 'none'
  private readonly options: JumpIntentOptions
  /** `down`: the push button is still held from leaving the gate. */
  constructor(options: JumpIntentOptions, down = false) { this.options = options; this.wasDown = down }

  read(controls: Controls, state: JumpState, cue: JumpCue): JumpInput {
    const pressed = controls.a && !this.wasDown, released = !controls.a && this.wasDown, second = controls.b && !this.wasSecond
    this.wasDown = controls.a; this.wasSecond = controls.b
    if (state.phase === 'inrun') this.takeOff(pressed, released, cue)
    if (state.phase === 'flight' && state.t > EARLIEST_LANDING) this.prepareLanding(pressed, second, cue)
    const letGo = this.options.holdLanding && state.phase === 'outrun' && !controls.a && this.land === 'telemark'
    const high = this.options.takeoff === 'release' && state.phase === 'inrun' && !controls.a && !this.jumped
    return { x: controls.x, y: controls.y, jump: this.jumped, land: this.land, high: high || letGo }
  }
  private takeOff(pressed: boolean, released: boolean, cue: JumpCue) {
    const fired = this.options.takeoff === 'tap' ? pressed : released && cue.takeoff < TAKEOFF_ARMED
    if (fired || (this.options.autoJump && cue.takeoff < AUTO_DELAY.jump)) this.jumped = true
  }
  private prepareLanding(pressed: boolean, second: boolean, cue: JumpCue) {
    if (this.land !== 'none') return
    if (pressed) this.land = 'telemark'
    else if (second) this.land = 'parallel'
    else if (this.options.autoLand && cue.landing < AUTO_DELAY.land) this.land = 'telemark'
  }
}
