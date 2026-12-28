import { VENUES, rollConditions, venueById } from '../data/venues.ts'
import type { Athlete } from './athlete.ts'
import { buildCourse, type Course } from './course.ts'
import { buildHill } from './hill.ts'
import { newJump, startJump, stepJump, type JumpEnv, type JumperParams } from './jump.ts'
import { scoreJump, type JumpScore } from './judge.ts'
import { flatSkills, juryGate } from './jury.ts'
import { makeRace, stepRace, RACE_DT, type Race } from './race.ts'
import { jumpTape, raceTape, splitTape } from './replay.ts'
import { hashSeed } from './rng.ts'
import type { PushScheme } from './stroke.ts'
import { airDensity, makeWind, snowFriction, type Conditions } from './wind.ts'

/**
 * Open competition against the clock and the tape measure. Everybody starts with the same athlete, the same weather and
 * the same help, so a leaderboard compares players and nothing else. A board id describes the complete set-up:
 *   jump:<venue>:<hill>          race:<venue>:<course>          with ":w2026-52" for the changing weekly task
 *   and ":cK7M2Q" for a tournament among friends, which gets its own weather and its own table
 * Results are never trusted as numbers. `verify` re-runs the recorded inputs and returns what really happened.
 */
export interface BoardInfo { id: string; kind: 'jump' | 'race'; venue: string; index: number; week: string | null; cup: string | null; name: string; unit: 'pts' | 's'; better: 'high' | 'low' }
export const TRIAL_ASSIST = { balance: 0.35, corner: 0.5, rhythm: 0.4 }
export const TRIAL_ATHLETE: Athlete = { id: 'trial', first: 'Test', last: 'Athlet', nation: 'AUT', gender: 'm', birthYear: 2002, massKg: 64, skills: flatSkills(78), potential: 78, style: 'pack', look: { face: 1, skin: 0, hair: 0, hairColor: 1, build: 0.3, height: 1 } }
/** ISO week of a date, for example "2026-52". */
export function weekId(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear(), w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7); return `${y}-${String(w).padStart(2, '0')}`
}
export function weeklyBoards(week: string): string[] { const h = hashSeed('weekly', week), v = VENUES[h % VENUES.length]!, u = VENUES[(h >>> 7) % VENUES.length]!; return [`jump:${v.id}:${(h >>> 3) % v.hills.length}:w${week}`, `race:${u.id}:1:w${week}`] }
export function parseBoard(id: string): BoardInfo {
  const m = /^(jump|race):([a-z]{3,16}):([01])(?::w(\d{4}-\d{2})|:c([A-Z2-9]{5}))?$/.exec(id); if (!m) throw new Error('unknown board')
  const v = VENUES.find((q) => q.id === m[2]); if (!v) throw new Error('unknown venue')
  const kind = m[1] as 'jump' | 'race', index = Number(m[3]), item = kind === 'jump' ? v.hills[index] : v.courses[index]; if (!item) throw new Error('unknown board')
  return { id, kind, venue: v.id, index, week: m[4] ?? null, cup: m[5] ?? null, name: `${item.name}${m[4] ? `, Woche ${m[4].slice(5)}` : ''}`, unit: kind === 'jump' ? 'pts' : 's', better: kind === 'jump' ? 'high' : 'low' }
}
export const allBoards = (): BoardInfo[] => VENUES.flatMap((v) => [...v.hills.map((_, i) => parseBoard(`jump:${v.id}:${i}`)), ...v.courses.map((_, i) => parseBoard(`race:${v.id}:${i}`))])
export function trialConditions(b: BoardInfo): Conditions {
  const v = venueById(b.venue); if (b.week || b.cup) return rollConditions(v, hashSeed(b.id))
  return { weather: 'sun', tempC: Math.round(v.climate.temp), altitude: v.altitude, wind: { mean: 0.1, gust: 0.35, cross: 0.15 }, snow: 'packed', hour: 12 }
}
export function jumpTrial(b: BoardInfo): { env: JumpEnv; params: JumperParams } {
  const hill = buildHill(venueById(b.venue).hills[b.index]!), c = trialConditions(b), seed = hashSeed(b.id)
  return { env: { hill, wind: makeWind(c.wind, seed), gate: juryGate(hill, c, 80), rho: airDensity(c), mu: snowFriction(c), seed }, params: { skills: TRIAL_ATHLETE.skills, massKg: TRIAL_ATHLETE.massKg, form: 1, assist: TRIAL_ASSIST.balance } }
}
export function raceTrial(b: BoardInfo, scheme: PushScheme = 'beat', course: Course = buildCourse(venueById(b.venue).courses[b.index]!)): Race {
  const c = trialConditions(b), distance = course.length
  return makeRace({ course, entries: [{ id: 'me', legs: [{ athlete: TRIAL_ATHLETE, dist: distance }], startAt: 0, grid: 0, form: 1, wax: 0.96, isPlayer: true, scheme }], distance, mu: snowFriction(c), rho: airDensity(c), wind: c.wind.mean * 0.7, seed: hashSeed(b.id), gridCols: 1, reserveScale: Math.max(0.4, (distance / 10000) ** 0.45), assist: { corner: TRIAL_ASSIST.corner, rhythm: TRIAL_ASSIST.rhythm } })
}
export interface TrialResult { value: number; distance?: number; score?: JumpScore }
/** Steps granted after the recorded inputs end: another engine may round differently and cross the line a moment later. */
const GRACE = 90
export function verify(b: BoardInfo, tape: string, course?: Course): TrialResult {
  if (tape.length > 200_000) throw new Error('tape too long')
  if (b.kind === 'jump') {
    const { env, params } = jumpTrial(b), t = jumpTape().load(tape), read = t.reader(), s = newJump(env); if (t.steps > 120 * 45) throw new Error('tape too long'); startJump(s)
    for (let i = 0, last = read(); i < t.steps + GRACE && s.phase !== 'done'; i++) { stepJump(s, last, env, params); if (i + 1 < t.steps) last = read() }
    if (s.phase !== 'done') throw new Error('jump not finished'); const score = scoreJump(s, env.hill.spec, env.seed, env.gate); return { value: score.total, distance: score.distance, score }
  }
  const { scheme, data } = splitTape(tape), r = raceTrial(b, scheme, course), t = raceTape().load(data), read = t.reader(), me = r.racers[0]!; if (t.steps > 60 * 1800) throw new Error('tape too long')
  for (let i = 0, last = read(); i < t.steps + GRACE && !me.finished; i++) { stepRace(r, { me: last }, RACE_DT); if (i + 1 < t.steps) last = read() }
  if (!me.finished) throw new Error('race not finished'); return { value: Math.round(me.time * 100) / 100 }
}
export const betterThan = (b: BoardInfo, x: number, y: number) => (b.better === 'high' ? x > y : x < y)
export const fmtTime = (t: number, digits = 1): string => { if (!Number.isFinite(t)) return '–'; const s = Math.max(0, t), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = (s % 60).toFixed(digits).padStart(digits ? 3 + digits : 2, '0').replace('.', ','); return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}` }
export const fmtNum = (n: number, d = 1) => n.toFixed(d).replace('.', ',').replace('-', '−')
export const fmtGap = (t: number, d = 1) => (!Number.isFinite(t) ? '–' : t < 0.05 ? '0,0' : t < 60 ? `+${fmtNum(t, d)}` : `+${fmtTime(t, d)}`)
export const fmtValue = (b: BoardInfo, v: number) => (b.kind === 'jump' ? `${fmtNum(v)} P.` : fmtTime(v, 2))
/** A challenge fits into a chat message: board, name and the inputs. */
export const encodeChallenge = (o: { board: string; name: string; value: number; tape: string }) => `NE1~${o.board}~${encodeURIComponent(o.name)}~${o.value}~${o.tape.replaceAll(' ', '.')}`
export function decodeChallenge(s: string): { board: BoardInfo; name: string; value: number; tape: string } {
  const p = s.trim().split('~'); if (p.length !== 5 || p[0] !== 'NE1') throw new Error('Das ist kein gültiger Code.')
  const board = parseBoard(p[1]!), tape = p[4]!.replaceAll('.', ' '), value = verify(board, tape).value; return { board, name: decodeURIComponent(p[2]!).slice(0, 24), value, tape }
}
