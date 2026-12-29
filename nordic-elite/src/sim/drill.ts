import type { Venue } from '../data/venues.ts'
import { rollConditions, venueById } from '../data/venues.ts'
import type { PlayerControl } from './assist.ts'
import type { Athlete } from './athlete.ts'
import type { JumpFocus } from './coach.ts'
import { buildCourse, type Course } from './course.ts'
import { buildHill } from './hill.ts'
import type { JumpEnv } from './jump.ts'
import { juryGate } from './jury.ts'
import { clamp } from './math.ts'
import { makeRace, runRace, stepRace, type EntrySpec, type Race } from './race.ts'
import { hashSeed } from './rng.ts'
import { airDensity, makeWind, raceAir, snowFriction, withWeather, type Conditions } from './wind.ts'

/** Training: what is practised, where and in which weather. The same plan always gives the same air, snow and start. */
export type Gusts = 'none' | 'some' | 'strong'
export interface JumpPlan { venue: string; hill: number; focus: JumpFocus; gate: number; wind: number; gusts: Gusts; weather: Conditions['weather']; tempo: number }
export type Rival = 'none' | 'ghost' | 'pacer'
/** `section` counts from 0, WHOLE_LOOP is the full loop from a standing start. */
export interface RacePlan { venue: string; loop: 0 | 1; section: number; rival: Rival; tired: boolean; weather: Conditions['weather'] }
export const WHOLE_LOOP = -1
export const JUMP_PLAN: JumpPlan = { venue: 'ramsau', hill: 0, focus: 'full', gate: 0, wind: 0, gusts: 'some', weather: 'sun', tempo: 1 }
export const RACE_PLAN: RacePlan = { venue: 'ramsau', loop: 0, section: WHOLE_LOOP, rival: 'ghost', tired: false, weather: 'sun' }
export const WIND_RANGE = { min: -2, max: 3, step: 0.5 }
export const GATE_RANGE = { min: -8, max: 8 }
const GUST: Record<Gusts, { gust: number; cross: number }> = { none: { gust: 0, cross: 0 }, some: { gust: 0.4, cross: 0.25 }, strong: { gust: 1.6, cross: 1.4 } }

/** An ordinary day of the place under the chosen sky. */
export function drillDay(venue: Venue, weather: Conditions['weather']): Conditions {
  const day = withWeather(rollConditions(venue, 7), weather)
  return { ...day, tempC: Math.min(-2, day.tempC), hour: weather === 'night' ? 19 : weather === 'dusk' ? 16 : 12 }
}
const gates = new Map<string, number>()
/** Gate from which this athlete lands between K-point and hill size in still air. */
export function ownGate(plan: JumpPlan, athlete: Athlete): number {
  const k = athlete.skills, level = Math.round(0.34 * k.jumpPower + 0.26 * k.jumpTech + 0.28 * k.flight + 0.12 * k.landing), key = `${plan.venue}:${plan.hill}:${plan.weather}:${level}`
  let gate = gates.get(key)
  if (gate === undefined) {
    const venue = venueById(plan.venue), day = drillDay(venue, plan.weather)
    gate = juryGate(buildHill(venue.hills[plan.hill]!), { ...day, wind: { mean: 0, gust: 0, cross: 0 } }, level); gates.set(key, gate)
  }
  return gate
}
/** `round` picks the gusts: the same number repeats the same air. */
export function drillJump(plan: JumpPlan, athlete: Athlete, round: number): JumpEnv {
  const venue = venueById(plan.venue), day = drillDay(venue, plan.weather), hill = buildHill(venue.hills[plan.hill]!), seed = hashSeed(plan.venue, plan.hill, round)
  return { hill, wind: makeWind({ mean: plan.wind, ...GUST[plan.gusts] }, seed), gate: clamp(ownGate(plan, athlete) + plan.gate, 0, hill.spec.gates - 1), rho: airDensity(day), mu: snowFriction(day), seed }
}

export interface Span { from: number; to: number; name: string }
export function spanOf(course: Course, section: number): Span {
  const list = course.spec.sections, part = list[section]
  if (!part) return { from: 0, to: course.length, name: 'Ganze Runde' }
  return { from: part.at * course.length, to: (list[section + 1]?.at ?? 1) * course.length, name: part.name }
}
/** Short parts are skied on a short reserve, like a sprint, so that saving strength stays a question. */
const RESERVE = { whole: 0.5, part: 0.42 }
const TIRED = { reserve: 0.4, fatigue: 0.45 }
export interface Rider { athlete: Athlete; control: PlayerControl }
export interface Start { plan: RacePlan; course: Course; me: Rider; pacer?: Athlete; speed: number }

/** One skier, or two with a pacemaker, from the start to the end of the chosen part. Splits lie at a third and two thirds. */
export function drillRace({ plan, course, me, pacer, speed }: Start): Race {
  const { from, to } = spanOf(course, plan.section), day = drillDay(venueById(plan.venue), plan.weather), whole = plan.section === WHOLE_LOOP
  const rider = (id: string, athlete: Athlete, own: boolean): EntrySpec => ({ id, legs: [{ athlete, dist: to }], startAt: 0, grid: own ? 0 : 1, form: 1, wax: 0.97, isPlayer: own, scheme: own ? me.control.scheme : undefined })
  const race = makeRace({
    course, distance: to, mu: snowFriction(day), rho: airDensity(day), wind: day.wind.mean * 0.7, air: raceAir(day), seed: hashSeed(plan.venue, plan.loop, plan.section), gridCols: 1, reserveScale: whole ? RESERVE.whole : RESERVE.part,
    assist: { corner: me.control.corner, rhythm: me.control.rhythm, carry: me.control.carry }, entries: [rider('me', me.athlete, true), ...(pacer ? [rider('pacer', pacer, false)] : [])],
  })
  race.splitDist = [from + (to - from) / 3, from + ((to - from) * 2) / 3, to]
  for (const [i, r] of race.racers.entries()) {
    if (!whole) Object.assign(r, { dist: from + i * 3.5, v: speed })
    if (plan.tired) { r.body.reserve = r.body.reserveMax * TIRED.reserve; r.body.fatigue = TIRED.fatigue }
  }
  return race
}
/** Time and entry speed of the athlete when the computer skis: the yardstick for a first run. */
export function parOf(plan: RacePlan, course: Course, athlete: Athlete): { time: number; speed: number } {
  const control: PlayerControl = { balance: 0, corner: 0, rhythm: 0, carry: 0, scheme: 'beat' }, { from } = spanOf(course, plan.section)
  const ride = (p: RacePlan, speed: number) => { const race = drillRace({ plan: p, course, me: { athlete, control }, pacer: athlete, speed }), r = race.racers[1]!; race.racers = [r]; race.order = [r]; return { race, r } }
  let speed = 0
  if (plan.section !== WHOLE_LOOP) { const { race, r } = ride({ ...plan, section: WHOLE_LOOP, tired: false }, 0); if (from > 1) { for (let i = 0; i < 20000 && r.dist < from; i++) stepRace(race, {}, 0.1); speed = r.v } else { runRace(race); speed = Math.min(7, r.v) } }
  const { race, r } = ride(plan, speed); r.dist = plan.section === WHOLE_LOOP ? r.dist : from; runRace(race)
  return { time: r.time, speed }
}
export const loopFor = (plan: RacePlan) => buildCourse(venueById(plan.venue).courses[plan.loop]!)
