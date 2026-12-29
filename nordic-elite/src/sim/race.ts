import { tailWind, type RaceAir } from './wind.ts'
import type { Athlete, Skills } from './athlete.ts'
import { sk } from './athlete.ts'
import type { Course } from './course.ts'
import { G, clamp, clamp01, lerp, smoothstep } from './math.ts'
import { hashSeed, makeRng, type Rng } from './rng.ts'
import { poleCost, poleThrust, stepPoles } from './poling.ts'
import { drive, naturalLength, newStroke, paceOf, pulse, stepStroke, strokePhase, type PushQuality, type PushScheme, type Stroke } from './stroke.ts'

/**
 * Cross-country simulation. Every skier, player or opponent, is moved by the same power balance:
 *   propulsion (W) = (gravity + glide friction + air drag) * speed
 * Metabolism uses the critical power model: work above the critical power empties an anaerobic reserve,
 * work below refills it, and time spent close to the limit produces lasting fatigue.
 */
export const RACE_DT = 1 / 60
/** `edge`: weight on the inner edges and quick steps, holds a bend at the price of thrust. */
export interface RaceInput { steer: number; pace: number; push: boolean; tuck: boolean; brake: boolean; edge?: boolean }
export const idleInput = (): RaceInput => ({ steer: 0, pace: 0.5, push: false, tuck: false, brake: false })

export type Technique = 'start' | 'v1' | 'v2' | 'double' | 'glide' | 'tuck' | 'brake' | 'fall' | 'finish'
export interface Leg { athlete: Athlete; dist: number }
export interface EntrySpec {
  id: string
  legs: Leg[]              // single race: one leg. Relay: one leg per exchange
  startAt: number          // seconds after the gun
  grid: number             // position on the start grid (rows of `gridCols`)
  form: number
  wax: number              // glide multiplier, 1 = neutral, lower = faster
  isPlayer?: boolean
  scheme?: PushScheme      // how the pushes of a player are read, default "beat"
}
export interface RaceSpec {
  course: Course
  entries: EntrySpec[]
  distance: number
  mu: number               // snow friction
  rho: number
  wind: number             // m/s, direction fixed in the venue frame (from -z)
  /** Gusty wind and falling snow. Without it the wind is even, as in the trials against the clock. */
  air?: RaceAir
  seed: number
  gridCols: number
  reserveScale: number     // short races use proportionally smaller reserves
  assist: { corner: number; rhythm?: number; carry?: number }
}

export interface Body { cp: number; reserveMax: number; reserve: number; fatigue: number; pMax: number; rec: number; eff: number; grip: number; mass: number }
export interface Racer {
  id: string; index: number; spec: EntrySpec
  leg: number; athlete: Athlete; body: Body
  bench: Record<string, { reserve: number; fatigue: number; at: number }>
  dist: number; s: number; d: number; v: number; vd: number
  power: number; phase: number; cadence: number; side: number
  tech: Technique; techT: number
  rhythm: number           // -1..1, quality of the current stroke chain
  lastTap: PushQuality; tapAt: number; tapped: boolean; pushHeld: boolean; combo: number
  draft: number; blockedBy: number; skid: number; fallT: number; off: boolean
  started: boolean; finished: boolean; finishTime: number; time: number
  rank: number; gap: number
  splits: number[]
  input: RaceInput
  brain: Brain | null
  stroke: Stroke | null    // set for players who push by themselves
  exhausted: boolean
}
export interface Race { spec: RaceSpec; t: number; racers: Racer[]; order: Racer[]; splitDist: number[]; done: boolean; tick: number }

interface Brain {
  rng: Rng; think: number; pace: number; dTarget: number; aggression: number; planEnd: number
  attackT: number; mood: number; side: number; sprintFrom: number; duel: number
}

export function makeBody(sks: Skills, massKg: number, form: number, reserveScale: number): Body {
  const cpKg = sk(sks.xcSpeed, 3.45, 5.0) * lerp(0.985, 1.015, sks.endurance / 100) * form
  const reserveMax = (sk(sks.sprint, 7, 15) + sk(sks.endurance, 6, 11)) * 1000 * reserveScale
  return {
    cp: cpKg * massKg, reserveMax, reserve: reserveMax, fatigue: 0, pMax: sk(sks.sprint, 1.5, 2.1), rec: sk(sks.endurance, 0.42, 0.95),
    eff: sk(sks.xcTech, 0.9, 0.985), grip: sk(sks.xcTech, 4.6, 7.4), mass: massKg + 4,
  }
}

export function makeRace(spec: RaceSpec): Race {
  const L = spec.course.length, splitDist: number[] = []
  for (let k = 1; k * L * 0.4 < spec.distance; k++) { const base = Math.floor((k - 1) / 2) * L; const q = base + (k % 2 ? 0.4 : 0.75) * L; if (q < spec.distance - 60) splitDist.push(q) }
  for (let q = L; q < spec.distance - 10; q += L) splitDist.push(q)
  splitDist.push(spec.distance)
  splitDist.sort((a, b) => a - b)
  const racers = spec.entries.map((e, index): Racer => {
    const athlete = e.legs[0]!.athlete, row = Math.floor(e.grid / spec.gridCols), col = e.grid % spec.gridCols
    const rng = makeRng(hashSeed(spec.seed, e.id))
    const sks = athlete.skills
    const w = spec.course.spec.width
    return {
      id: e.id, index, spec: e, leg: 0, athlete, body: makeBody(sks, athlete.massKg, e.form, spec.reserveScale), bench: {},
      dist: -row * 3.2 - 1, s: 0, d: spec.gridCols > 1 ? lerp(-w / 2 + 0.9, w / 2 - 0.9, col / (spec.gridCols - 1)) : 0, v: 0, vd: 0,
      power: 0, phase: rng.next(), cadence: 1, side: 1, tech: 'start', techT: 0, rhythm: 0, lastTap: 'none', tapAt: -9, tapped: false, pushHeld: false, combo: 0,
      draft: 0, blockedBy: -1, skid: 0, fallT: 0, off: false, started: false, finished: false, finishTime: NaN, time: 0, rank: index + 1, gap: 0,
      splits: [], input: idleInput(), exhausted: false, stroke: e.isPlayer && e.scheme && e.scheme !== 'beat' ? newStroke() : null,
      brain: e.isPlayer ? null : {
        rng, think: rng.next() * 0.2, pace: 0.5, dTarget: 0, side: rng.chance(0.5) ? 1 : -1, attackT: 0, duel: 0,
        aggression: ({ front: 0.75, pack: 0.45, closer: 0.25, climber: 0.6 })[athlete.style] + rng.gauss(0, 0.1),
        mood: rng.gauss(0, sk(sks.consistency, 0.05, 0.012)), planEnd: rng.range(0.02, 0.1),
        sprintFrom: sk(sks.sprint, 260, 420) + rng.gauss(0, 40),
      },
    }
  })
  return { spec, t: 0, racers, order: racers.slice(), splitDist, done: false, tick: 0 }
}

export const gradeAt = (r: Race, dist: number) => r.spec.course.at(r.spec.course.grade, dist)
const curvAt = (r: Race, dist: number) => r.spec.course.at(r.spec.course.curv, dist)

/** One simulation step for the whole field. `player` maps racer id -> input for human controlled skiers. */
export function stepRace(r: Race, player: Record<string, RaceInput>, dt = RACE_DT): void {
  if (r.done) return
  r.t += dt; r.tick++
  const ord = r.order
  ord.sort((a, b) => (b.finished ? 1e7 - b.finishTime : b.dist) - (a.finished ? 1e7 - a.finishTime : a.dist))
  for (let i = 0; i < ord.length; i++) ord[i]!.rank = i + 1
  for (let i = 0; i < ord.length; i++) {
    const a = ord[i]!
    if (a.finished && a.v < 0.3) continue
    if (!a.started) { if (r.t < a.spec.startAt) continue; a.started = true; a.techT = 0 }
    const inp = player[a.id]
    if (inp) a.input = inp
    else if (a.brain) think(r, a, i, dt)
    move(r, a, i, dt)
  }
  r.done = r.racers.every((a) => a.finished)
}

/** New snow slows whoever breaks the trail; skiers behind glide in the packed line. */
function ploughing(r: Race, a: Racer): number {
  const powder = r.spec.air?.powder ?? 0; return powder ? 1 + powder * (0.13 - 0.11 * Math.min(1, a.draft / 0.26)) * Math.min(1, 0.35 + r.t / 700) : 1
}
/** How much it pays to stay behind others: head wind and new snow, 0..1. */
const shelter = (r: Race) => { const w = r.spec.air; return w ? clamp01((Math.hypot(w.x, w.z) - 1) * 0.25 + w.powder * 0.5) : 0 }
/** Bend technique: more hold, less thrust. On a straight it only costs speed. */
const EDGE = { grip: 1.24, power: 0.55 }
const RHYTHM_CHANGE: Record<PushQuality, number> = { none: 0, perfect: 0.16, good: 0.06, off: -0.14, hasty: -0.2 }

/** The pushes of the player drive the skier: phase, side and rhythm follow them. */
function playerStroke(r: Race, a: Racer, allowed: boolean, natural: number, dt: number) {
  const st = a.stroke!, assist = r.spec.assist
  const help = { window: assist.rhythm ?? 0.4, carry: assist.carry ?? 0 }, poles = a.spec.scheme === 'poles'
  const verdict = poles ? stepPoles(st, { down: a.input.push, pace: a.input.pace, allowed }, natural, help, dt) : stepStroke(st, { down: a.input.push, scheme: a.spec.scheme!, allowed }, natural, help, dt)
  a.phase = strokePhase(st); a.cadence = 1 / st.length
  if (st.pushed) a.side = -a.side
  if (st.since > st.length * 1.6) a.rhythm *= Math.exp(-dt / 0.8)
  if (st.pushed && st.carried > (poles ? 1 : 0)) a.rhythm *= poles ? 0.7 : 0.9
  if (verdict === 'none') return
  a.lastTap = verdict; a.tapAt = r.t; a.combo = verdict === 'perfect' ? a.combo + 1 : verdict === 'good' ? a.combo : 0
  a.rhythm = clamp(a.rhythm + RHYTHM_CHANGE[verdict], -0.6, verdict === 'perfect' ? 1 : Math.max(0.6, a.rhythm))
}

/** Former scheme: the simulation sets the beat, the player taps on it. Opponents use the same clock. */
function followBeat(r: Race, a: Racer, tech: Technique, pushing: boolean, paceIn: number, dt: number) {
  a.cadence = tech === 'v1' ? lerp(0.95, 1.35, paceIn) : tech === 'double' ? lerp(0.62, 0.95, paceIn) : lerp(0.66, 1.05, paceIn)
  const before = a.phase
  a.phase += a.cadence * dt * (pushing ? 1 : 0.35)
  if (a.phase >= 1) { a.phase -= 1; a.side = -a.side; if (!a.tapped) { a.combo = 0; if (!a.brain) a.rhythm += (0 - a.rhythm) * 0.6 } a.tapped = false }
  if (a.input.push && !a.pushHeld && pushing && !a.brain) {
    const err = Math.min(before, 1 - before) / a.cadence            // seconds from the beat
    a.tapAt = r.t; a.tapped = true
    if (err < 0.075) { a.lastTap = 'perfect'; a.combo++; a.rhythm = Math.min(1, Math.max(a.rhythm, 0.45) + 0.12) }
    else if (err < 0.15) { a.lastTap = 'good'; a.rhythm = clamp(a.rhythm + 0.08, 0, 0.6) }
    else { a.lastTap = 'off'; a.combo = 0; a.rhythm = Math.max(-0.6, a.rhythm - 0.35) }
  }
  a.pushHeld = a.input.push
}

function move(r: Race, a: Racer, oi: number, dt: number) {
  const { course, mu, rho } = r.spec, b = a.body, inp = a.input
  const grade = gradeAt(r, a.dist), theta = Math.atan(grade), kap = curvAt(r, a.dist)
  const half = course.spec.width / 2
  if (!a.finished) a.time = r.t - a.spec.startAt
  a.techT += dt
  b.fatigue = clamp01(b.fatigue)

  // --- fall ---------------------------------------------------------------------------------
  if (a.fallT > 0) {
    a.fallT -= dt; a.tech = 'fall'; a.v = Math.max(a.v - 6 * dt, a.fallT < 0.9 ? 1 : 0.2); a.skid = 0
    advance(r, a, dt); b.reserve = Math.min(b.reserveMax, b.reserve + b.cp * 0.3 * dt); a.power = 0
    return
  }

  // --- neighbours: slipstream and blocking ----------------------------------------------------
  let draft = 0; a.blockedBy = -1
  let limit = Infinity
  for (let k = oi - 1; k >= 0 && k >= oi - 8; k--) {
    const o = r.order[k]!
    const gap = o.dist - a.dist
    if (o.finished || !o.started) continue
    if (gap > 9) break
    const side = Math.abs(o.d - a.d)
    if (gap > 0.6 && side < 1.1) draft = Math.max(draft, 0.34 * (1 - smoothstep(2.2, 9, gap)) * (1 - side / 1.4))
    if (gap < 2.5 && gap > -0.2 && side < 0.72) { a.blockedBy = o.index; limit = Math.min(limit, o.v + (gap - 1.7) * 1.4) }
    if (Math.abs(gap) < 1.9 && side < 0.8) { const push = (0.8 - side) * 2.4 * dt * (a.d >= o.d ? 1 : -1); a.d += push; o.d -= push * 0.6 }
  }
  a.draft += (draft - a.draft) * Math.min(1, dt * 2)

  // --- technique ------------------------------------------------------------------------------
  const down = grade < -0.03 && a.v > 6.5
  const canPush = !(grade < -0.055 && a.v > 9) && !inp.brake && !inp.edge && !(inp.tuck && down)
  let tech: Technique
  if (a.finished) tech = 'finish'
  else if (inp.brake) tech = 'brake'
  else if (a.techT < 2.6 && a.dist < 26) tech = 'start'
  else if (inp.edge && a.v > 2.5) tech = 'glide'
  else if (inp.tuck && (down || a.v > 8)) tech = 'tuck'
  else if (!canPush || (a.stroke && a.started && a.stroke.since > a.stroke.length * 1.9 && a.v > 1.5)) tech = 'glide'
  else if (grade > 0.052 || a.v < 3.6) tech = 'v1'
  else if (grade < -0.012 || a.v > 9.4) tech = 'double'
  else tech = 'v2'
  if (tech !== a.tech) { a.tech = tech; if (tech !== 'finish') a.techT = Math.max(a.techT, 3) }

  // --- rhythm ----------------------------------------------------------------------------------
  const natural = naturalLength(grade)
  if (a.stroke) playerStroke(r, a, canPush, natural, dt)
  const pushing = tech === 'v1' || tech === 'v2' || tech === 'double' || tech === 'start'
  const poles = a.spec.scheme === 'poles', paceIn = a.stroke && !poles ? paceOf(a.stroke, natural) : clamp01(inp.pace)
  if (!a.stroke) followBeat(r, a, tech, pushing, paceIn, dt)
  const rhythmGain = a.stroke && poles ? poleThrust(a.stroke, a.rhythm) : 1 + a.rhythm * (a.rhythm > 0 ? 0.055 : 0.07)

  // --- metabolism -----------------------------------------------------------------------------
  const cp = b.cp * (1 - 0.16 * b.fatigue)
  const lvl = paceIn < 0.5 ? lerp(0.5, 0.95, paceIn * 2) : paceIn < 0.8 ? lerp(0.95, 1.2, (paceIn - 0.5) / 0.3) : lerp(1.2, b.pMax, (paceIn - 0.8) / 0.2)
  let want = pushing ? cp * lvl * (1 + clamp(grade * 1.3, -0.25, 0.16)) : tech === 'glide' ? cp * (inp.edge ? EDGE.power : 0.12) : 0
  const left = b.reserve / b.reserveMax
  if (a.exhausted && left > 0.14) a.exhausted = false
  if (left <= 0.002) a.exhausted = true
  if (a.stroke && pushing) want *= poles ? poleCost(a.stroke) : drive(a.stroke, natural)
  if (a.exhausted) want = Math.min(want, cp * 0.84)
  else want = Math.min(want, cp * lerp(1.02, b.pMax, smoothstep(0, 0.22, left)))
  if (a.finished) want = 0
  a.power += (want - a.power) * Math.min(1, dt * 2.6)
  const over = a.power - cp
  if (over > 0) b.reserve = Math.max(0, b.reserve - over * dt)
  else b.reserve = Math.min(b.reserveMax * (1 - 0.35 * b.fatigue), b.reserve - over * b.rec * 0.42 * dt)
  const strain = Math.max(0, a.power / cp - 0.96)
  b.fatigue += (strain * strain * 0.0085 + (left < 0.15 ? 0.0011 : 0)) * dt / r.spec.reserveScale

  // --- forces ---------------------------------------------------------------------------------
  const cda = { start: 0.56, v1: 0.58, v2: 0.55, double: 0.48, glide: 0.42, tuck: 0.24, brake: 0.62, fall: 0.5, finish: 0.6 }[tech] * (1 - a.draft)
  const hd = course.at(course.heading, a.dist)
  const rel = a.v - (r.spec.air ? tailWind(r.spec.air, { x: course.at(course.x, a.dist), z: course.at(course.z, a.dist), heading: hd }, r.t) : r.spec.wind * Math.cos(hd))
  const offTrack = Math.abs(a.d) > half - 0.2
  a.off = offTrack
  const glide = mu * a.spec.wax * (offTrack ? 3.4 : 1) * ploughing(r, a)
  const thrust = Math.min(175, a.power * b.eff * rhythmGain / Math.max(1.1, a.v)) * (a.stroke ? pulse(a.phase) : 1)
  let f = thrust - b.mass * G * Math.sin(theta) - glide * b.mass * G * Math.cos(theta) - 0.5 * rho * cda * rel * Math.abs(rel)
  if (inp.brake) f -= b.mass * 3.4 * smoothstep(0.5, 4, a.v)
  if (a.finished) f -= b.mass * 1.5

  // --- cornering ------------------------------------------------------------------------------
  const need = a.v * a.v * Math.abs(kap), grip = b.grip * (tech === 'tuck' ? 0.68 : inp.edge ? EDGE.grip : inp.brake ? 1.12 : 1) * (offTrack ? 0.6 : 1)
  const slide = Math.max(0, need - grip)
  a.skid += (clamp01(slide / 4) - a.skid) * Math.min(1, dt * 6)
  if (slide > 0) f -= b.mass * Math.min(3.2, slide * 0.42)
  const outward = kap > 0 ? 1 : -1                                   // left bend pushes to the right
  const drift = outward * (slide * 0.75 + Math.min(need, grip) * (inp.edge ? 0.07 : 0.17) * (1 - r.spec.assist.corner * (a.brain ? 1 : 1)) * (a.brain ? 0 : 1))
  const authority = lerp(1.5, 2.7, clamp01(a.v / 9)) * (1 - 0.55 * a.skid)
  const vdT = inp.steer * authority + drift
  a.vd += (vdT - a.vd) * Math.min(1, dt * 5)
  a.d += a.vd * dt
  if (Math.abs(a.d) > half + 0.6) {
    a.d = Math.sign(a.d) * (half + 0.6)
    if (Math.abs(a.vd) > 2.1 && a.v > 8.5) { a.fallT = 3.2; a.v *= 0.45; a.combo = 0; a.rhythm = 0 } else f -= b.mass * 2.2 * smoothstep(3, 8, a.v)
    a.vd *= -0.2
  }
  if (a.skid > 0.93 && a.v > 13 && Math.abs(a.d) > half - 0.5) { a.fallT = 3.6; a.v *= 0.4 }

  a.v = Math.max(a.finished ? 0 : 0.4, a.v + f / b.mass * dt)
  if (a.v > limit) a.v = Math.max(Math.min(a.v, limit), a.v - 7 * dt, 1)
  advance(r, a, dt)
}

function advance(r: Race, a: Racer, dt: number) {
  const kap = curvAt(r, a.dist), prev = a.dist
  // the inside line is shorter: centre line progress per metre skied depends on the offset
  a.dist += a.v * dt / clamp(1 + kap * a.d, 0.7, 1.4)
  a.s = ((a.dist % r.spec.course.length) + r.spec.course.length) % r.spec.course.length
  if (a.finished) return
  while (a.splits.length < r.splitDist.length && a.dist >= r.splitDist[a.splits.length]!) {
    const mark = r.splitDist[a.splits.length]!, f = (mark - prev) / Math.max(1e-6, a.dist - prev)
    a.splits.push(r.t - dt + f * dt)                                 // race clock, comparable between racers
  }
  if (a.dist >= r.spec.distance) {
    a.finished = true
    a.finishTime = a.splits[a.splits.length - 1] ?? r.t
    a.time = a.finishTime - a.spec.startAt
    a.tech = 'finish'; a.techT = 0
    return
  }
  // relay exchange
  const legs = a.spec.legs
  let end = 0
  for (let k = 0; k <= a.leg; k++) end += legs[k]!.dist
  if (a.leg < legs.length - 1 && a.dist >= end) {
    a.bench[a.athlete.id] = { reserve: a.body.reserve, fatigue: a.body.fatigue, at: r.t }
    a.leg++
    a.athlete = legs[a.leg]!.athlete
    a.body = makeBody(a.athlete.skills, a.athlete.massKg, a.spec.form, r.spec.reserveScale)
    const rested = a.bench[a.athlete.id]
    if (rested) {
      const rest = r.t - rested.at
      a.body.fatigue = rested.fatigue * Math.exp(-rest / 420)
      a.body.reserve = Math.min(a.body.reserveMax, rested.reserve + a.body.reserveMax * (1 - Math.exp(-rest / 160)))
    }
    a.exhausted = false; a.techT = 0
  }
}

/** Opponent decisions: energy plan, pack behaviour, attacks, sprint, line and overtaking. Four to five times a second. */
function think(r: Race, a: Racer, oi: number, dt: number) {
  const b = a.brain!, inp = a.input
  b.think -= dt; b.attackT = Math.max(0, b.attackT - dt)
  // steering runs every step so that lines stay smooth
  inp.steer = clamp((b.dTarget - a.d) * 1.1 - a.vd * 0.25, -1, 1)
  if (b.think > 0) return
  b.think = 0.2 + b.rng.next() * 0.06
  const body = a.body, course = r.spec.course, total = r.spec.distance
  const grade = gradeAt(r, a.dist), ahead = gradeAt(r, a.dist + 35), left = body.reserve / body.reserveMax
  const prog = clamp01(a.dist / total), togo = total - a.dist
  const sks = a.athlete.skills, style = a.athlete.style
  // planned reserve over the race: almost everything is spent at the line
  const plan = lerp(1, 0.12 + b.planEnd, prog ** (style === 'closer' ? 1.9 : style === 'front' ? 0.95 : 1.35))
  let pace = 0.565 + clamp((left - plan) * 0.8, -0.24, 0.2) + b.mood
  // power goes where it gains most time: climbs
  if (grade > 0.03) pace += (style === 'climber' ? 0.17 : 0.1) * smoothstep(0.03, 0.09, grade)
  else if (grade < -0.02) pace -= 0.16
  if (ahead < -0.04 && grade > 0.02) pace += 0.05                     // over the top
  // neighbours
  const front = nearestAhead(r, oi), back = oi + 1 < r.order.length ? r.order[oi + 1]! : null
  const gapF = front ? front.dist - a.dist : 1e9, gapB = back && back.started ? a.dist - back.dist : 1e9
  if (front && gapF < 5 && togo > b.sprintFrom && b.attackT <= 0) {
    const stronger = body.cp * (0.8 + 0.4 * left) > front.body.cp * (0.8 + 0.4 * (front.body.reserve / front.body.reserveMax)) * 1.015
    const wait = style === 'closer' || (style === 'pack' && prog < 0.75) || !stronger
    const pays = shelter(r); if (wait && a.blockedBy < 0) pace -= 0.05 + (0.08 + 0.06 * pays) * a.draft       // sit in and save energy
    if (!wait && b.rng.chance((0.02 + 0.05 * b.aggression * (grade > 0.03 ? 2 : 0.6)) * (1 - 0.5 * pays)) && left > 0.4) { b.attackT = b.rng.range(7, 14); b.duel = front.index }
  }
  if (front && gapF >= 5 && gapF < 30 && left > plan - 0.08) pace += 0.05 + 0.05 * b.aggression   // close the gap
  if (back && gapB < 4 && back.v > a.v + 0.25 && left > 0.35 && prog > 0.3) pace += 0.06 * b.aggression + 0.03   // answer an attack
  if (b.attackT > 0) pace = Math.max(pace, 0.86)
  if (togo < b.sprintFrom) pace = Math.max(pace, lerp(1, 0.84, togo / b.sprintFrom) - (left < 0.05 ? 0.2 : 0))
  if (a.techT < 6 && a.dist < 60) pace = Math.max(pace, 0.72)
  if (left < 0.06 && togo > 200) pace = Math.min(pace, 0.42)
  b.pace += (clamp(pace, 0.15, 1) - b.pace) * 0.5
  inp.pace = b.pace
  // downhill: tuck, brake before bends that are too fast
  const look = clamp(a.v * 1.7, 12, 42)
  let maxK = 0, kSign = 0
  for (let q = 4; q <= look; q += 6) { const k = curvAt(r, a.dist + q); if (Math.abs(k) > Math.abs(maxK)) { maxK = k; kSign = Math.sign(k) } }
  const vSafe = Math.sqrt(body.grip * lerp(0.9, 1.12, sks.xcTech / 100) / Math.max(0.002, Math.abs(maxK)))
  inp.brake = a.v > vSafe * 1.08 && a.v > 7
  inp.tuck = !inp.brake && (grade < -0.028 || (a.v > 9 && grade < 0.015)) && a.v < vSafe * 0.98
  // line: apex on the inside, drift out on straights, then overtake if someone is in the way
  const half = course.spec.width / 2 - 0.7
  let d = Math.abs(maxK) > 0.012 ? -kSign * half * 0.8 : b.side * 0.55
  if (Math.abs(maxK) <= 0.012 && front && gapF < 7 && togo > 60 && front.v >= a.v - 0.15) d = front.d
  const blocker = a.blockedBy >= 0 ? r.racers[a.blockedBy]! : front && gapF < 6 && a.v > front.v + 0.25 ? front : null
  if (blocker) {
    const L = roomOn(r, a, oi, -1, half), R = roomOn(r, a, oi, 1, half)
    const bias = -kSign * 0.4 + (a.d > blocker.d ? 0.3 : -0.3)
    if (Math.max(L, R) > 0.9) d = R + bias > L - bias ? Math.min(half, blocker.d + 1.15) : Math.max(-half, blocker.d - 1.15)
  }
  b.dTarget = clamp(d, -half, half)
  // technique quality of opponents: slow wander around their skill
  a.rhythm = clamp(sk(sks.xcTech, 0.05, 0.6) + Math.sin(r.t * 0.11 + a.index) * 0.18 - (a.exhausted ? 0.4 : 0), -0.4, 0.8)
}

function nearestAhead(r: Race, oi: number): Racer | null {
  for (let k = oi - 1; k >= 0; k--) { const o = r.order[k]!; if (!o.finished && o.started) return o }
  return null
}
function roomOn(r: Race, a: Racer, oi: number, dir: number, half: number): number {
  let free = dir > 0 ? half - a.d : a.d + half
  for (let k = Math.max(0, oi - 6); k <= Math.min(r.order.length - 1, oi + 4); k++) {
    const o = r.order[k]!
    if (o === a || o.finished || Math.abs(o.dist - a.dist) > 5) continue
    const lat = (o.d - a.d) * dir
    if (lat > 0.3) free = Math.min(free, lat - 0.7)
  }
  return free
}

/** Gap to the leader at the last common split, in seconds. */
export function gapAtSplit(r: Race, a: Racer, ref: Racer): { split: number; gap: number } | null {
  const k = Math.min(a.splits.length, ref.splits.length) - 1
  return k < 0 ? null : { split: k, gap: a.splits[k]! - ref.splits[k]! }
}
/** Live gap estimate between two racers: distance over the speed of the one behind. */
export const liveGap = (a: Racer, b: Racer) => (b.finished && a.finished ? a.finishTime - b.finishTime : (b.dist - a.dist) / Math.max(3, a.v))

/** Headless run for competitions without player (or after the player has finished). */
export function runRace(r: Race, dt = 0.1, maxT = 7200): Race {
  while (!r.done && r.t < maxT) stepRace(r, {}, dt)
  return r
}
export const lateralLimit = (c: Course) => c.spec.width / 2 - 0.4
