import { describe, expect, it } from 'vitest'
import { REAL_VENUES } from '../src/data/venues.ts'
import { lessonsFor } from '../src/game/lessons.ts'
import type { Controls } from '../src/input/controls.ts'
import { EffortSwitch, HARD, RACE_PACE, SPRINT, paceState } from '../src/input/effort.ts'
import { RaceIntent, isTuckable, safeSpeed } from '../src/input/raceIntent.ts'
import { buildCourse } from '../src/sim/course.ts'
import { RACE_DT, idleInput, makeRace, stepRace, type Race, type RaceInput } from '../src/sim/race.ts'
import { markTape, quantRace, raceTape, splitTape } from '../src/sim/replay.ts'
import { TRIAL_ATHLETE, parseBoard, raceTrial, verify } from '../src/sim/trial.ts'
import { migrate, freshSave } from '../src/state/save.ts'

const course = buildCourse(REAL_VENUES[3]!.courses[0]!)
const solo = (distance = course.length): Race => makeRace({ course, distance, entries: [{ id: 'me', legs: [{ athlete: TRIAL_ATHLETE, dist: distance }], startAt: 0, grid: 0, form: 1, wax: 1, isPlayer: true, scheme: 'poles' }], mu: 0.027, rho: 1.15, wind: 0, seed: 3, gridCols: 1, reserveScale: 0.54, assist: { corner: 0.55, rhythm: 0.4, carry: 0 } })
type Tap = (race: Race) => boolean
const onBeat: Tap = (race) => { const { since, length } = race.racers[0]!.stroke!; return since > length - 0.04 }
const steer = (race: Race) => { const me = race.racers[0]!; return Math.max(-1, Math.min(1, -me.d * 0.9 - me.vd * 0.4)) }
function lap(tap: Tap, part: Partial<RaceInput> = {}, distance?: number): { race: Race; time: number } {
  const race = solo(distance), me = race.racers[0]!
  while (!me.finished && race.t < 900) stepRace(race, { me: { ...idleInput(), pace: 0.56, steer: steer(race), push: tap(race), ...part } })
  return { race, time: me.time }
}

describe('pole planting', () => {
  const clean = lap(onBeat)
  it('rewards the beat, and the legs alone still finish', () => {
    const legs = lap(() => false); expect(legs.time).toBeGreaterThan(clean.time * 1.25); expect(legs.race.racers[0]!.finished).toBe(true)
    expect(clean.race.racers[0]!.rhythm).toBeGreaterThan(0.8)
  })
  it('punishes hammering', () => { const hammer = lap((race) => Math.floor(race.t * 12) % 2 === 0); expect(hammer.time).toBeGreaterThan(clean.time * 1.1); expect(hammer.race.racers[0]!.rhythm).toBeLessThan(0) })
  it('makes hard skiing faster and more expensive, until the reserve is gone', () => {
    const calm = lap(onBeat, {}, 500), hard = lap(onBeat, { pace: 0.78 }, 500); expect(hard.time).toBeLessThan(calm.time - 2); expect(hard.race.racers[0]!.body.reserve).toBeLessThan(calm.race.racers[0]!.body.reserve)
    expect(lap(onBeat, { pace: 0.78 }).time).toBeGreaterThan(clean.time)
  })
  it('counts one plant per beat', () => {
    const race = solo(), me = race.racers[0]!; let plants = 0, last = me.tapAt
    for (let i = 0; i < 60 * 12; i++) { stepRace(race, { me: { ...idleInput(), pace: 0.56, steer: steer(race), push: onBeat(race) } }); if (me.tapAt !== last) { last = me.tapAt; plants++ } }
    expect(plants).toBeGreaterThan(7); expect(plants).toBeLessThan(14)
  })
})
describe('bend technique', () => {
  /** Highest skid through the tightest bend at a speed that is too high for it. */
  const through = (edge: boolean) => {
    let at = 0; for (let s = 60; s < course.length; s += 4) if (Math.abs(course.at(course.curv, s)) > Math.abs(course.at(course.curv, at))) at = s
    const race = solo(), me = race.racers[0]!; Object.assign(me, { dist: at - 20, v: 9.5 }); let skid = 0
    for (let i = 0; i < 60 * 4; i++) { stepRace(race, { me: { ...idleInput(), pace: 0.56, steer: steer(race), edge } }); skid = Math.max(skid, me.skid) }
    return skid
  }
  it('holds better than free gliding', () => { expect(through(true)).toBeLessThan(through(false)) })
  it('costs time on a whole lap', () => { expect(lap(onBeat, { edge: true }).time).toBeGreaterThan(lap(onBeat).time * 1.2) })
  it('steps in on the easy level when the bend is too fast', () => {
    const race = solo(), me = race.racers[0]!, controls: Controls = { x: 0, y: 0, a: false, b: false, c: false, d: false, pace: 0.56, look: 0 }
    let at = 0; for (let s = 60; s < course.length; s += 4) if (Math.abs(course.at(course.curv, s)) > Math.abs(course.at(course.curv, at))) at = s
    me.dist = at - 8; me.v = safeSpeed(race, me) * 1.05; const read = (autoBrake: boolean) => new RaceIntent({ autoTuck: false, autoBrake }).read(controls, race, me, RACE_DT)
    if (me.v > 7) { expect(read(true).edge).toBe(true); expect(read(false).edge).toBe(false) }
  })
})
describe('effort switch', () => {
  const run = (latching: boolean, held: { hard?: boolean; sprint?: boolean }[]) => { const effort = new EffortSwitch(); effort.latching = latching; effort.reset(); for (const h of held) effort.step({ hard: false, sprint: false, ...h }, 0.1); return paceState.level }
  const tap = [{ hard: true }, {}], sprint = [{ sprint: true }, {}], long = [...Array.from({ length: 6 }, () => ({ hard: true })), {}]
  it('latches on a tap and ends on the next one', () => { expect(run(true, tap)).toBe(HARD); expect(run(true, [...tap, ...tap])).toBe(RACE_PACE) })
  it('lasts only as long as the button is held after a long press', () => { expect(run(true, long.slice(0, -1))).toBe(HARD); expect(run(true, long)).toBe(RACE_PACE) })
  it('changes from hard to sprint and ends the sprint', () => { expect(run(true, [...tap, ...sprint])).toBe(SPRINT); expect(run(true, [...tap, ...sprint, ...sprint])).toBe(RACE_PACE) })
  it('never latches when switched off', () => { expect(run(false, tap)).toBe(RACE_PACE) })
})
describe('recording and saves', () => {
  it('keeps the bend technique on the tape and re-runs to the same time', () => {
    const board = parseBoard('race:ramsau:1'), race = raceTrial(board, 'poles'), me = race.racers[0]!, tape = raceTape()
    while (!me.finished && race.t < 900) { const input = quantRace({ ...idleInput(), pace: 0.78, steer: steer(race), push: onBeat(race), edge: Math.floor(race.t) % 20 === 0 }); tape.push(input); stepRace(race, { me: input }) }
    const marked = markTape('poles', tape.toString()); expect(splitTape(marked).scheme).toBe('poles'); expect(me.finished).toBe(true); expect(verify(board, marked).value).toBeCloseTo(me.time, 1)
  })
  it('moves the former standard to the four buttons once and keeps a later choice', () => {
    const save = JSON.parse(JSON.stringify(freshSave())) as { settings: Record<string, unknown> }
    save.settings.scheme = 'stroke'; expect(migrate(save)!.settings.scheme).toBe('stroke')
    delete save.settings.latch; expect(migrate(save)!.settings.scheme).toBe('poles'); save.settings.scheme = 'load'; expect(migrate(save)!.settings.scheme).toBe('load')
  })
})
describe('lessons with four buttons', () => {
  it('can be passed by doing what they ask', () => {
    for (const lesson of lessonsFor('poles')) {
      if (lesson.scene !== 'race') continue
      const race = solo(9000), me = race.racers[0]!, check = lesson.check(); Object.assign(me, { dist: lesson.start(course).dist, v: lesson.start(course).speed }); let progress = 0, side = 1
      while (progress < 1 && race.t < 120) {
        if (Math.abs(me.d) > course.spec.width / 2 - 1.4) side = -Math.sign(me.d)
        const bend = Math.abs(course.at(course.curv, me.dist)) > 0.012
        stepRace(race, { me: { ...idleInput(), pace: lesson.id === 'sprint' ? 1 : 0.56, steer: lesson.id === 'steer' ? side : steer(race), push: onBeat(race), tuck: isTuckable(race, me), edge: lesson.id === 'curve' && bend } }); progress = check(race, me, RACE_DT)
      }
      expect(progress, lesson.id).toBe(1)
    }
  })
})
