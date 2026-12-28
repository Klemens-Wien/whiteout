/**
 * Compares the push schemes of the cross-country race with simulated players. No rendering.
 *   node --experimental-strip-types tools/control-lab.ts
 * A simulated player follows one energy plan in all schemes and differs only in motor precision.
 */
import { VENUES } from '../src/data/venues.ts'
import { buildCourse, type Course } from '../src/sim/course.ts'
import { RACE_DT, gradeAt, idleInput, makeRace, stepRace, type Race, type Racer } from '../src/sim/race.ts'
import { makeRng, type Rng } from '../src/sim/rng.ts'
import { naturalLength, type PushScheme } from '../src/sim/stroke.ts'
import { TRIAL_ATHLETE } from '../src/sim/trial.ts'

interface Human { name: string; spread: number; terrain: number }
const HUMANS: Human[] = [
  { name: 'ungeübt', spread: 0.16, terrain: 0.16 },
  { name: 'mittel', spread: 0.08, terrain: 0.08 },
  { name: 'sicher', spread: 0.04, terrain: 0.04 },
]
type Habit = 'opponent' | 'plan' | 'hammer' | 'hold' | 'none' | 'alternate'
const PLAN = [{ pace: 0.28, stroke: 1.45 }, { pace: 0.56, stroke: 1 }, { pace: 0.78, stroke: 0.8 }, { pace: 1, stroke: 0.68 }]
const STANDARD = { corner: 0.55, rhythm: 0.4, carry: 0 }, EASY = { corner: 0.9, rhythm: 1, carry: 3 }, PRO = { corner: 0, rhythm: 0, carry: 0 }
const SEEDS = [1, 2, 3, 4]
const DISTANCE = 2500

function effort(racer: Racer): number {
  const left = racer.body.reserve / racer.body.reserveMax, togo = DISTANCE - racer.dist
  if (togo < 250 && left > 0.1) return 3
  return left > 0.55 ? 2 : left > 0.2 ? 1 : 0
}

function steerAndBrake(course: Course, racer: Racer) {
  let bend = 0
  for (let ahead = 4; ahead < 40; ahead += 6) { const k = course.at(course.curv, racer.dist + ahead); if (Math.abs(k) > Math.abs(bend)) bend = k }
  const line = Math.abs(bend) > 0.012 ? -Math.sign(bend) * 2 : 0
  return { steer: Math.max(-1, Math.min(1, (line - racer.d) * 0.9 - racer.vd * 0.4)), brake: racer.v > 7 && racer.v > Math.sqrt(5.6 / Math.max(0.002, Math.abs(bend))) * 1.1 }
}

/** Decides step by step whether the thumb is down. */
class Thumb {
  private next = 0.4; private down = 0; private odd = false; taps = 0
  private human: Human; private habit: Habit; private scheme: PushScheme; private rng: Rng
  constructor(human: Human, habit: Habit, scheme: PushScheme, rng: Rng) { this.human = human; this.habit = habit; this.scheme = scheme; this.rng = rng }
  step(race: Race, racer: Racer): boolean {
    if (this.habit === 'none') return false
    if (this.habit === 'hold') return true
    this.next -= RACE_DT; this.down -= RACE_DT
    if (this.next <= 0) this.tap(race, racer)
    return this.down > 0
  }
  private tap(race: Race, racer: Racer) {
    this.taps++; this.odd = !this.odd
    const natural = naturalLength(gradeAt(race, racer.dist)), noise = 1 + this.rng.gauss(0, this.human.spread)
    if (this.habit === 'hammer') { this.next = 1 / 6; this.down = 1 / 12; return }
    if (this.scheme === 'beat') { this.next = this.untilBeat(racer); this.down = 0.08; return }
    const felt = 1 + this.human.terrain * Math.sin(race.t * 0.21 + this.human.spread * 40)
    const swing = this.habit === 'alternate' ? (this.odd ? 0.78 : 1.22) : 1
    this.next = Math.max(0.15, natural * PLAN[effort(racer)]!.stroke * felt * swing * noise)
    this.down = this.scheme === 'load' ? Math.min(this.next * 0.8, 0.42 * natural * (1 + this.rng.gauss(0, this.human.spread * 2))) : 0.08
  }
  private untilBeat(racer: Racer): number {
    const beat = (1 - racer.phase) / racer.cadence, whole = beat < 0.3 ? beat + 1 / racer.cadence : beat
    return Math.max(0.1, whole + this.rng.gauss(0, this.human.spread) * 0.9)
  }
}

interface Outcome { time: number; perMinute: number; rhythm: number; low: number }
function run(course: Course, scheme: PushScheme, human: Human, habit: Habit, seed: number, assist = STANDARD): Outcome {
  const race = makeRace({ course, entries: [{ id: 'me', legs: [{ athlete: TRIAL_ATHLETE, dist: DISTANCE }], startAt: 0, grid: 0, form: 1, wax: 0.96, isPlayer: habit !== 'opponent', scheme }], distance: DISTANCE, mu: 0.027, rho: 1.15, wind: 0, seed: 3, gridCols: 1, reserveScale: 0.54, assist })
  const racer = race.racers[0]!, thumb = new Thumb(human, habit, scheme, makeRng(seed * 97))
  let rhythm = 0, steps = 0, low = 1
  while (!race.done && race.t < 1500) {
    const grade = gradeAt(race, racer.dist + 4), tuckable = (grade < -0.028 && racer.v > 6.5) || (racer.v > 9.6 && grade < 0.01)
    const input = { ...idleInput(), ...steerAndBrake(course, racer), pace: PLAN[effort(racer)]!.pace, push: thumb.step(race, racer), tuck: false }
    input.tuck = tuckable && !input.brake
    stepRace(race, habit === 'opponent' ? {} : { me: input }); rhythm += racer.rhythm; steps++; low = Math.min(low, racer.body.reserve / racer.body.reserveMax)
  }
  return { time: racer.finished ? racer.time : NaN, perMinute: thumb.taps / (race.t / 60), rhythm: rhythm / steps, low }
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
const courses = VENUES.filter((v) => v.real).slice(0, 4).map((v) => buildCourse(v.courses[0]!))
function report(scheme: PushScheme, human: Human, habit: Habit, assist = STANDARD, note = '') {
  const all = courses.flatMap((course) => SEEDS.map((seed) => run(course, scheme, human, habit, seed, assist)))
  const time = mean(all.map((o) => o.time))
  console.log((scheme + note).padEnd(16), human.name.padEnd(8), habit.padEnd(10), Number.isNaN(time) ? 'nicht im Ziel' : `${time.toFixed(1)} s`, `| ${mean(all.map((o) => o.perMinute)).toFixed(0)} Impulse/min | Rhythmus ${mean(all.map((o) => o.rhythm)).toFixed(2)} | Reserve min ${mean(all.map((o) => o.low)).toFixed(2)}`)
}
report('beat', HUMANS[1]!, 'opponent')
for (const scheme of ['beat', 'stroke', 'load'] as const) {
  for (const human of HUMANS) report(scheme, human, 'plan')
  for (const habit of ['hammer', 'hold', 'none', 'alternate'] as const) if (scheme !== 'beat' || habit !== 'alternate') report(scheme, HUMANS[1]!, habit)
}
for (const [note, assist] of [[' Einfach', EASY], [' Profi', PRO]] as const) {
  for (const human of HUMANS) report('stroke', human, 'plan', assist, note)
  report('stroke', HUMANS[1]!, 'hammer', assist, note)
}
