import { gradeAt, idleInput, stepRace, RACE_DT, type RaceInput } from '../src/sim/race.ts'
import { TAKEOFF_TIME, TELEMARK_TIME, newJump, startJump, stepJump, timeToGround } from '../src/sim/jump.ts'
import { jumpTape, quantJump, quantRace, raceTape } from '../src/sim/replay.ts'
import { jumpTrial, parseBoard, raceTrial } from '../src/sim/trial.ts'

/** A plain player: balances with the stick, presses at the edge, sets the landing. Returns the input tape. */
export function jumpTapeOf(board: string, o: { early?: number; lean?: number; telemark?: number } = {}): string {
  const { env, params } = jumpTrial(parseBoard(board)), s = newJump(env), tape = jumpTape(), c = (v: number) => Math.max(-1, Math.min(1, v)); startJump(s)
  for (let i = 0; i < 120 * 40 && s.phase !== 'done'; i++) {
    const h = env.hill, jump = s.phase === 'inrun' && s.dist / Math.max(1, s.v) - TAKEOFF_TIME <= 0.008 + (o.early ?? 0), low = s.phase === 'flight' && timeToGround(s, h) <= (o.telemark ?? TELEMARK_TIME + 0.12)
    const inp = quantJump({ x: c(-2.4 * s.r - 0.9 * s.rd), y: c(-2.4 * (s.p - (o.lean ?? 0.12)) - 0.9 * s.pd), jump, land: low ? 'telemark' : 'none' }); tape.push(inp); stepJump(s, inp, env, params)
  }
  return tape.toString()
}
export function raceTapeOf(board: string, pace = 0.62): string {
  const r = raceTrial(parseBoard(board)), me = r.racers[0]!, C = r.spec.course, tape = raceTape()
  for (let i = 0; i < 60 * 1200 && !me.finished; i++) {
    let m = 0; for (let q = 4; q < 40; q += 6) { const k = C.at(C.curv, me.dist + q); if (Math.abs(k) > Math.abs(m)) m = k } const want = Math.abs(m) > 0.012 ? -Math.sign(m) * 2 : 0, down = gradeAt(r, me.dist + 4) < -0.028 && me.v > 6.5
    const inp: RaceInput = quantRace({ ...idleInput(), steer: Math.max(-1, Math.min(1, (want - me.d) * 0.9 - me.vd * 0.4)), pace, push: !down && (me.phase < 0.03 || me.phase > 0.985), tuck: down, brake: me.v > Math.sqrt(5.6 / Math.max(0.002, Math.abs(m))) * 1.1 && me.v > 7 }); tape.push(inp); stepRace(r, { me: inp }, RACE_DT)
  }
  return tape.toString()
}

import { makeRoster } from '../src/data/roster.ts'
import { FORMATS, type FormatId, type LengthId } from '../src/data/rules.ts'
import { VENUES, rollConditions } from '../src/data/venues.ts'
import { overall } from '../src/sim/athlete.ts'
import { isJunior } from '../src/sim/season.ts'
import { Competition, individualEntries, teamEntries } from '../src/sim/competition.ts'
export const ROSTER = makeRoster(1, 2026), SENIORS = ROSTER.filter((a) => !isJunior(a, 2026)), MEN = SENIORS.filter((a) => a.gender === 'm').sort((a, b) => overall(b.skills) - overall(a.skills))
export function makeComp(f: FormatId, seed = 100, o: { player?: string; length?: LengthId; venue?: number; size?: number } = {}): Competition {
  const d = FORMATS[f], v = VENUES[(o.venue ?? Object.keys(FORMATS).indexOf(f)) % VENUES.length]!
  const entries = d.team > 1 ? teamEntries(SENIORS, d.team, d.genders ?? ['m', 'm', 'm', 'm'], d.field) : individualEntries(MEN.slice(0, o.size ?? d.field), o.player)
  return new Competition({ id: 't', name: d.name, venue: v, hillIndex: 0, format: f, gender: d.genders ? 'x' : 'm', length: o.length ?? 'short', seed, cond: rollConditions(v, seed), entries, pressure: 0.5 })
}
