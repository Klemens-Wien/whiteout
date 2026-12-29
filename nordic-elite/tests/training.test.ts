import { describe, expect, it } from 'vitest'
import { VENUES } from '../src/data/venues.ts'
import { FORMATS } from '../src/data/rules.ts'
import { distanceText } from '../src/ui/select/FormatCards.tsx'
import { hint, verdicts } from '../src/ui/training/advice.ts'
import { handover, makeCoach, reviewJump } from '../src/sim/coach.ts'
import { JUMP_PLAN, RACE_PLAN, WHOLE_LOOP, drillJump, drillRace, loopFor, ownGate, parOf, spanOf, type JumpPlan } from '../src/sim/drill.ts'
import { scoreJump } from '../src/sim/judge.ts'
import { newJump, startJump, stepJump, type JumpEnv, type JumperParams, type JumpInput, type JumpState } from '../src/sim/jump.ts'
import { stepRace } from '../src/sim/race.ts'
import { jumpTape, quantJump } from '../src/sim/replay.ts'
import { worldCalendar } from '../src/sim/season.ts'
import { TRIAL_ATHLETE } from '../src/sim/trial.ts'
import { freshSave, migrate } from '../src/state/save.ts'

const params: JumperParams = { skills: TRIAL_ATHLETE.skills, massKg: TRIAL_ATHLETE.massKg, form: 1, assist: 0.45 }
const plan = (p: Partial<JumpPlan> = {}): JumpPlan => ({ ...JUMP_PLAN, gusts: 'none', ...p })
/** The coach with one deliberate mistake. */
function jump(env: JumpEnv, spoil: (input: JumpInput, s: JumpState) => JumpInput = (i) => i) {
  const s = newJump(env), coach = makeCoach(env), tape = jumpTape(); startJump(s)
  for (let i = 0; i < 6000 && s.phase !== 'done'; i++) { const input = quantJump(spoil(coach.control(s), s)); tape.push(input); stepJump(s, input, env, params) }
  return { s, review: reviewJump(env, params, tape), score: scoreJump(s, env.hill.spec, env.seed, env.gate) }
}
const HILLS = VENUES.flatMap((v) => v.hills.map((_, hill) => ({ venue: v.id, hill, hs: v.hills[hill]!.hs, k: v.hills[hill]!.k })))

describe('coach', () => {
  it('lands standing with a telemark near the K point on every hill', () => {
    for (const { venue, hill, hs, k } of HILLS) {
      const { s } = jump(drillJump(plan({ venue, hill }), TRIAL_ATHLETE, 1)), name = `${venue} ${hs}`
      expect(s.crashed, name).toBe(false); expect(s.mode, name).toBe('telemark'); expect(Math.abs(s.pressErr), name).toBeLessThan(0.02)
      expect(s.distance, name).toBeGreaterThan(k * 0.9); expect(s.distance, name).toBeLessThan(hs * 1.06)
    }
  })
  it('hands over in the right phase', () => {
    for (const venue of ['ramsau', 'kulm']) {
      const env = drillJump(plan({ venue }), TRIAL_ATHLETE, 1)
      for (const [focus, phase] of [['table', 'inrun'], ['air', 'flight'], ['landing', 'flight']] as const) {
        const { from, until } = handover(env, params, focus), s = newJump(env), coach = makeCoach(env); startJump(s); while (s.clock < until) stepJump(s, coach.control(s), env, params)
        expect(from, `${venue} ${focus}`).toBeGreaterThan(0); expect(until - from, `${venue} ${focus}`).toBeGreaterThan(1); expect(s.phase, `${venue} ${focus}`).toBe(phase)
      }
    }
  })
})
describe('review', () => {
  const env = drillJump(plan({ venue: 'kulm' }), TRIAL_ATHLETE, 1)
  it('finds nothing to complain about in a jump of the coach', () => {
    const { review, score } = jump(env), list = verdicts(review, score)
    expect(list.map((v) => v.name)).toEqual(['Anlauf', 'Absprung', 'Flug', 'Landung']); for (const v of list) expect(Math.abs(v.lost), v.name).toBeLessThan(1); expect(hint(list, score)).toBeNull()
  })
  it('puts each mistake where it happened', () => {
    const upright = jump(env, (i, s) => (s.phase === 'inrun' ? { ...i, high: true } : i)).review, early = jump(env, (i, s) => (s.phase === 'inrun' ? { ...i, jump: s.dist / Math.max(1, s.v) < 0.42 } : i)).review
    const lean = jump(env, (i, s) => (s.phase === 'flight' ? { ...i, y: Math.max(-1, Math.min(1, -2.4 * (s.p - 0.5) - 0.9 * s.pd)) } : i)).review
    const worst = (r: typeof early) => Object.entries(r.lost).sort((a, b) => b[1] - a[1])[0]![0]
    expect(worst(upright)).toBe('inrun'); expect(upright.crouch).toBeLessThan(0.2); expect(worst(early)).toBe('takeoff'); expect(early.timing).toBeGreaterThan(0.05); expect(worst(lean)).toBe('flight')
  })
  it('names a landing that was never set', () => {
    const { review, score } = jump(env, (i) => ({ ...i, land: 'none' })); expect(review.landing).toBeNaN()
    const list = verdicts(review, score); expect(list[3]!.text).toContain('nicht gesetzt'); expect(hint(list, score)).toContain('Landung')
  })
})
describe('plans', () => {
  it('repeats the same air for the same round and changes it for the next', () => {
    const gusty = plan({ venue: 'ruka', gusts: 'strong', wind: 1 }), at = (round: number) => { const { wind } = drillJump(gusty, TRIAL_ATHLETE, round); return Array.from({ length: 12 }, (_, i) => wind.head(i * 0.7, i * 9)) }
    expect(at(3)).toEqual(at(3)); expect(at(3)).not.toEqual(at(4))
  })
  it('moves the gate from the usual one and stays on the ladder', () => {
    const usual = ownGate(plan(), TRIAL_ATHLETE), gates = drillJump(plan(), TRIAL_ATHLETE, 1).hill.spec.gates
    expect(drillJump(plan({ gate: 2 }), TRIAL_ATHLETE, 1).gate).toBe(Math.min(gates - 1, usual + 2)); expect(drillJump(plan({ gate: -99 }), TRIAL_ATHLETE, 1).gate).toBe(0)
  })
  it('skis every section of every loop from its start to its end', () => {
    for (const { id, courses } of VENUES) for (const loop of [0, 1] as const) {
      const base = { ...RACE_PLAN, venue: id, loop }, course = loopFor(base), sum = course.spec.sections.reduce((n, _, i) => { const { from, to } = spanOf(course, i); return n + to - from }, 0)
      expect(courses[loop], id).toBeDefined(); expect(sum, id).toBeCloseTo(course.length, 3)
      for (let section = 0; section < course.spec.sections.length; section++) { const { from, to, name } = spanOf(course, section), par = parOf({ ...base, section }, course, TRIAL_ATHLETE), mean = (to - from) / par.time; expect(mean, `${id} ${name}`).toBeGreaterThan(2); expect(mean, `${id} ${name}`).toBeLessThan(24) }
    }
  }, 60_000)
  it('starts tired legs with less strength and is slower with them', () => {
    const base = { ...RACE_PLAN, section: 3 }, course = loopFor(base); expect(parOf({ ...base, tired: true }, course, TRIAL_ATHLETE).time).toBeGreaterThan(parOf(base, course, TRIAL_ATHLETE).time)
    expect(parOf({ ...base, section: WHOLE_LOOP }, course, TRIAL_ATHLETE).time).toBeGreaterThan(300)
  })
  it('lets the pacemaker start beside the skier', () => {
    const base = { ...RACE_PLAN, venue: 'kulm', section: 2, rival: 'pacer' as const }, course = loopFor(base), control = { balance: 0, corner: 0.5, rhythm: 0.5, carry: 0, scheme: 'poles' as const }
    const race = drillRace({ plan: base, course, me: { athlete: TRIAL_ATHLETE, control }, pacer: { ...TRIAL_ATHLETE, id: 'p' }, speed: 6 }), before = race.racers[0]!.dist; for (let i = 0; i < 30; i++) stepRace(race, {}, 1 / 30)
    expect(race.racers).toHaveLength(2); expect(race.racers[1]!.dist).toBeGreaterThan(before); expect(race.racers[1]!.finished).toBe(false)
  })
})
describe('calendar, texts and save', () => {
  it('has a ski flying event at the Kulm in the world cup', () => {
    const kulm = worldCalendar(1, 2026).filter((e) => e.venue === 'kulm'); expect(kulm).toHaveLength(1); expect(kulm[0]).toMatchObject({ cup: 'world', format: 'compact', name: 'Skifliegen am Kulm' })
  })
  it('shows the distance that is really skied on the short loop', () => {
    const kulm = VENUES.find((v) => v.id === 'kulm')!; expect(distanceText(FORMATS.compact, { gender: 'm', length: 'full', venue: kulm })).toContain('7,5 km')
  })
  it('gives old saves an empty log book and keeps a full one', () => {
    const { training: _, ...old } = freshSave(); expect(migrate(old)!.training).toEqual(freshSave().training)
    const full = { ...freshSave(), training: { ...freshSave().training, jump: { ...JUMP_PLAN, venue: 'kulm', gate: -2 }, runs: [{ key: 'a', venue: 'kulm', part: 'Abfahrt', who: 'me', name: 'A', time: 9, tired: false, at: '2026-12-01' }] } }
    expect(migrate(JSON.parse(JSON.stringify(full)))!.training).toEqual(full.training)
  })
})
