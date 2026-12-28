import { clamp } from '../sim/math.ts'
import { gradeAt, type Race, type RaceInput, type Racer } from '../sim/race.ts'
import type { Controls } from './controls.ts'

export interface RaceIntentOptions { autoTuck: boolean; autoBrake: boolean }

const HOLD_FOR_TUCK = 0.16
const LOOK_AHEAD = { seconds: 1.7, min: 12, max: 42 }

/** The tuck pays off here: a real descent, or high speed on flat ground. */
export function isTuckable(race: Race, racer: Racer): boolean {
  const grade = gradeAt(race, racer.dist + 4)
  return (grade < -0.028 && racer.v > 6.5) || (racer.v > 9.6 && grade < 0.01)
}

/** Highest speed the skis hold in the sharpest bend ahead. */
export function safeSpeed(race: Race, racer: Racer): number {
  const course = race.spec.course, reach = clamp(racer.v * LOOK_AHEAD.seconds, LOOK_AHEAD.min, LOOK_AHEAD.max)
  let sharpest = 0.002
  for (let ahead = 4; ahead <= reach; ahead += 6) sharpest = Math.max(sharpest, Math.abs(course.at(course.curv, racer.dist + ahead)))
  return Math.sqrt(racer.body.grip / sharpest)
}

/** Turns the state of the controls into the input of the race simulation. */
export class RaceIntent {
  private held = 0
  private readonly options: RaceIntentOptions
  constructor(options: RaceIntentOptions) { this.options = options }

  read(controls: Controls, race: Race, racer: Racer, dt: number): RaceInput {
    this.held = controls.a ? this.held + dt : 0
    const tuckable = isTuckable(race, racer), taps = racer.spec.scheme === 'stroke'
    const brake = controls.c || (this.options.autoBrake && racer.v > 7 && racer.v > safeSpeed(race, racer) * 1.06)
    const wantsTuck = controls.b || (controls.a && (!taps || this.held > HOLD_FOR_TUCK)) || this.options.autoTuck
    return { steer: controls.x, pace: controls.pace, push: controls.a && (taps || !tuckable), tuck: tuckable && !brake && wantsTuck, brake }
  }
}
