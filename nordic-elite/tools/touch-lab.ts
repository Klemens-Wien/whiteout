/**
 * Compares three touch concepts for the race with ONE simulated right thumb that needs time to travel between buttons.
 *   node --experimental-strip-types tools/touch-lab.ts
 *   hold   four buttons, effort lasts only while its button is held
 *   latch  four buttons, effort stays on after a tap, the thumb returns to the poles
 *   one    one button, the interval between two taps sets the effort
 * Simulated players only. Travel time follows Fitts' law with assumed constants.
 */
import { VENUES } from '../src/data/venues.ts'
import { buildCourse, type Course } from '../src/sim/course.ts'
import { RACE_DT, gradeAt, idleInput, makeRace, stepRace, type Race, type Racer } from '../src/sim/race.ts'
import { makeRng, type Rng } from '../src/sim/rng.ts'
import { naturalLength } from '../src/sim/stroke.ts'
import { TRIAL_ATHLETE } from '../src/sim/trial.ts'

type Concept = 'hold' | 'latch' | 'one'
type Key = 'pole' | 'fast' | 'sprint' | 'curve' | 'brake'
interface Human { name: string; spread: number; travel: number }
type Habit = 'plan' | 'polesOnly' | 'effortOnly' | 'hammer' | 'none' | 'noCurve'
const HUMANS: Human[] = [{ name: 'ungeübt', spread: 0.16, travel: 1.4 }, { name: 'mittel', spread: 0.08, travel: 1 }, { name: 'sicher', spread: 0.04, travel: 0.85 }]
/** Centre and size in px from the lower right corner. */
const KEYS: Record<Key, [x: number, y: number, size: number]> = { pole: [74, 74, 112], fast: [158, 154, 72], sprint: [62, 192, 66], curve: [184, 60, 70], brake: [174, 140, 72] }
const FITTS = { a: 0.09, b: 0.11 }
const DISTANCE = 2500, SEEDS = [1, 2, 3], ASSIST = { corner: 0.55, rhythm: 0.4, carry: 0 }
const PACE = [0.56, 0.56, 0.78, 1]

const bendAhead = (course: Course, racer: Racer, far: number) => { let bend = 0; for (let q = 2; q < far; q += 4) { const k = course.at(course.curv, racer.dist + q); if (Math.abs(k) > Math.abs(bend)) bend = k } return bend }
function wantedEffort(racer: Racer, grade: number): number {
  const left = racer.body.reserve / racer.body.reserveMax, togo = DISTANCE - racer.dist
  if (togo < 250 && left > 0.1) return 3
  return left > 0.62 || (grade > 0.03 && left > 0.4) ? 2 : 1
}

class Thumb {
  at: Key = 'pole'; travel = 0; moves = 0; taps = 0; level = 1
  private busy = 0; private next = 0.5; private down = 0; private change = 0
  private human: Human; private rng: Rng
  constructor(human: Human, rng: Rng) { this.human = human; this.rng = rng }
  go(key: Key) {
    if (this.at === key) return
    const [x, y] = KEYS[this.at], [u, v, size] = KEYS[key], d = Math.hypot(x - u, y - v)
    this.busy = (FITTS.a + FITTS.b * Math.log2(d / size + 1)) * this.human.travel; this.travel += d; this.moves++; this.at = key
  }
  tick() { this.busy -= RACE_DT; this.down -= RACE_DT; this.next -= RACE_DT; this.change -= RACE_DT }
  get ready() { return this.busy <= 0 }
  /** Taps on the beat, late or early by the motor noise. */
  pole(untilBeat: number, length: number): boolean {
    if (this.at !== 'pole' || !this.ready) { this.next = -1; return false }
    if (this.next <= 0 && this.down <= -0.1) {
      if (this.next > -0.5 && this.next <= 0 && this.armed) { this.down = 0.08; this.taps++; this.armed = false }
      else { this.next = Math.max(0.05, (untilBeat < length * 0.25 ? untilBeat + length : untilBeat) + this.rng.gauss(0, this.human.spread) * length); this.armed = true }
    }
    return this.down > 0
  }
  private armed = false
  rngGauss() { return this.rng.gauss(0, 1) }
  hammer() { if (this.next <= 0) { this.next = 1 / 6; this.down = 1 / 12; this.taps++ } return this.down > 0 }
  /** Switches the latched effort with one tap. */
  latch(level: number) {
    if (this.level === level || this.change > 0) return
    const key: Key = level === 3 || (level === 1 && this.level === 3) ? 'sprint' : 'fast'
    this.go(key); if (this.ready) { this.level = level; this.taps++; this.change = 1.5 }
  }
}

interface Outcome { time: number; travel: number; moves: number; taps: number; poles: number; rhythm: number }
function run(course: Course, concept: Concept, human: Human, habit: Habit, seed: number): Outcome {
  const scheme = concept === 'one' ? 'stroke' as const : 'poles' as const
  const race: Race = makeRace({ course, entries: [{ id: 'me', legs: [{ athlete: TRIAL_ATHLETE, dist: DISTANCE }], startAt: 0, grid: 0, form: 1, wax: 0.96, isPlayer: true, scheme }], distance: DISTANCE, mu: 0.027, rho: 1.15, wind: 0, seed: 3, gridCols: 1, reserveScale: 0.54, assist: ASSIST })
  const me = race.racers[0]!, thumb = new Thumb(human, makeRng(seed * 97)); let since = 9, wait = 0.4, depth = 0, rhythm = 0, steps = 0
  while (!race.done && race.t < 1200) {
    thumb.tick()
    const grade = gradeAt(race, me.dist + 4), here = bendAhead(course, me, Math.max(8, me.v * 1.1)), far = bendAhead(course, me, Math.max(12, me.v * 1.7)), safe = Math.sqrt(me.body.grip / Math.max(0.002, Math.abs(far)))
    const line = Math.abs(here) > 0.012 ? -Math.sign(here) * 2 : 0, input = { ...idleInput(), pace: 0.56, steer: Math.max(-1, Math.min(1, (line - me.d) * 0.9 - me.vd * 0.4)) }
    const tuckable = (grade < -0.028 && me.v > 6.5) || (me.v > 9.6 && grade < 0.01), effort = tuckable ? Math.max(2, wantedEffort(me, grade)) : wantedEffort(me, grade)
    const tooFast = me.v > 6.5 && me.v > safe * 0.97, curve = tooFast && habit !== 'noCurve' && habit !== 'none' && habit !== 'hammer' && concept !== 'one'
    input.brake = me.v > 7 && me.v > safe * (curve ? 1.24 : 1.08)
    const st = me.stroke!, beat = { until: st.length - st.since, length: st.length }
    if (habit === 'hammer') input.push = thumb.hammer()
    else if (concept === 'one' && habit !== 'none') {
      since += RACE_DT; wait -= RACE_DT
      if (wait <= 0) { wait = Math.max(0.15, naturalLength(grade) * [1.45, 1, 0.8, 0.68][effort]! * (1 + Math.sin(race.t * 0.21) * human.spread) * (1 + thumb.rngGauss() * human.spread)); since = 0; thumb.taps++ }
      input.push = since < 0.08; input.tuck = tuckable && !input.brake
    } else if (habit !== 'none') {
      if (curve) { thumb.go('curve'); input.edge = thumb.ready; input.pace = concept === 'latch' ? PACE[thumb.level]! : 0.56 }
      else if (concept === 'latch') {
        if (habit !== 'polesOnly' && thumb.level !== effort) thumb.latch(effort); else thumb.go('pole')
        if (tuckable && thumb.level < 2 && habit !== 'polesOnly') thumb.latch(2)
        input.pace = PACE[thumb.level]!; input.push = thumb.pole(beat.until, beat.length); input.tuck = tuckable && thumb.level >= 2 && !input.brake
      } else {
        const holds = habit === 'effortOnly' ? effort >= 2 : tuckable || (habit !== 'polesOnly' && effort === 3)
        thumb.go(holds ? (effort === 3 && !tuckable ? 'sprint' : 'fast') : 'pole')
        if (holds && thumb.ready) { input.pace = PACE[effort]!; input.tuck = tuckable && !input.brake }
        else input.push = thumb.pole(beat.until, beat.length)
      }
    } else input.tuck = false
    stepRace(race, { me: input }); depth += st.depth; rhythm += me.rhythm; steps++
  }
  const minutes = race.t / 60
  return { time: me.finished ? me.time : NaN, travel: thumb.travel / minutes, moves: thumb.moves / minutes, taps: thumb.taps / minutes, poles: depth / steps, rhythm: rhythm / steps }
}
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
const courses = VENUES.filter((v) => v.real).slice(0, 4).map((v) => buildCourse(v.courses[0]!))
function report(concept: Concept, human: Human, habit: Habit) {
  const all = courses.flatMap((course) => SEEDS.map((seed) => run(course, concept, human, habit, seed))), time = mean(all.map((o) => o.time))
  console.log(concept.padEnd(6), human.name.padEnd(8), habit.padEnd(11), (Number.isNaN(time) ? 'nicht im Ziel' : `${time.toFixed(1)} s`).padEnd(14), `Wege ${mean(all.map((o) => o.moves)).toFixed(0)}/min, ${mean(all.map((o) => o.travel)).toFixed(0)} px/min | Tipps ${mean(all.map((o) => o.taps)).toFixed(0)}/min | Stockeinsatz ${mean(all.map((o) => o.poles)).toFixed(2)} | Rhythmus ${mean(all.map((o) => o.rhythm)).toFixed(2)}`)
}
for (const concept of ['hold', 'latch', 'one'] as const) {
  for (const human of HUMANS) report(concept, human, 'plan')
  for (const habit of ['hammer', 'none', ...(concept === 'one' ? [] : ['polesOnly', 'noCurve'] as const), ...(concept === 'hold' ? ['effortOnly'] as const : [])] as const) report(concept, HUMANS[1]!, habit)
}
