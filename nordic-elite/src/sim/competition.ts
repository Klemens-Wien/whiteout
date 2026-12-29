import { COMPACT_GAPS, ELIM_DEDUCT, FORMATS, RACE_POINTS_PER_MIN, type FormatDef, type FormatId, type LengthId, type RaceDef } from '../data/rules.ts'
import type { Venue } from '../data/venues.ts'
import type { PlayerControl } from './assist.ts'
import { overall, sk, type Athlete, type Gender } from './athlete.ts'
import { buildCourse, type Course } from './course.ts'
import { buildHill, type Hill } from './hill.ts'
import { makePilot, runJump, type JumpEnv, type JumpState, type JumperParams } from './jump.ts'
import { scoreJump, type JumpScore } from './judge.ts'
import { juryGate } from './jury.ts'
import { clamp, round1 } from './math.ts'
import { makeRace, runRace, type EntrySpec, type Race, type Racer } from './race.ts'
import { hashSeed, makeRng } from './rng.ts'
import { airDensity, makeWind, raceAir, snowFriction, windForStart, type Conditions } from './wind.ts'

/**
 * A competition from the start list to the result. No rendering, no player special cases: the player's jumps and
 * races are recorded through the same functions as those of every opponent.
 */
/** Holder of a World Cup standing: overall, best jumper, best skier. */
export type BibRole = 'leader' | 'jumper' | 'skier'
export interface Entry { id: string; name: string; nation: string; athletes: Athlete[]; bib: number; isPlayer: boolean; ranking: number; role?: BibRole }
export type WaxId = 'cold' | 'universal' | 'wet'
export interface CompetitionSpec {
  id: string; name: string; venue: Venue; hillIndex: number; format: FormatId; gender: Gender | 'x'; length: LengthId; seed: number; cond: Conditions; entries: Entry[]
  pressure: number                                 // 0 training .. 1 championships
  shape?: Record<string, { jump: number; xc: number }>   // fitness multipliers from the career
  assist?: PlayerControl
}
export interface JumpRow { entry: Entry; athlete: Athlete; score: JumpScore; order: number; gate: number; round: number; points: number }
export interface StageInfo { kind: 'jump' | 'race'; index: number; label: string; race?: RaceDef; round: number }
export interface Standing { entry: Entry; rank: number; points: number; jumpRank: number; gap: number; raceTime: number; finish: number; dnf: boolean; note?: string }

const WAX_TEMP: Record<WaxId, [number, number]> = { cold: [-30, -7], universal: [-9, -1], wet: [-2.5, 20] }
/** Glide multiplier: the right wax saves friction, the wrong one costs. */
export function waxFactor(w: WaxId, c: Conditions): number {
  const [lo, hi] = WAX_TEMP[w], off = Math.max(0, lo - c.tempC, c.tempC - hi)
  return clamp((w === 'universal' ? 0.985 : 0.96) + off * 0.022 + (c.snow === 'wet' && w !== 'wet' ? 0.03 : 0), 0.96, 1.14)
}
export const bestWax = (c: Conditions): WaxId => (['cold', 'universal', 'wet'] as WaxId[]).reduce((a, b) => (waxFactor(b, c) < waxFactor(a, c) ? b : a))

export class Competition {
  readonly spec: CompetitionSpec; readonly def: FormatDef; readonly hill: Hill; readonly stages: StageInfo[]
  stage = 0
  jumps: JumpRow[] = []
  races: Race[] = []
  wax: Record<string, WaxId> = {}
  gate: number; baseGate: number
  /** Seconds behind the leader at the start of the race, by entry id. */
  startGaps: Record<string, number> = {}
  final: Standing[] = []
  eliminated: Record<string, { stage: number; place: number }> = {}
  private daily = new Map<string, { jump: number; xc: number }>()
  private courses: Course[]
  private k: number                                 // raced distance / official distance
  constructor(spec: CompetitionSpec) {
    this.spec = spec; this.def = FORMATS[spec.format]; this.hill = buildHill(spec.venue.hills[spec.hillIndex]!); this.courses = spec.venue.courses.map(buildCourse)
    const races = this.def.races[spec.gender === 'w' ? 'w' : 'm'], J: StageInfo[] = Array.from({ length: this.def.jumps }, (_, i) => ({ kind: 'jump', index: i, round: i, label: this.def.cut ? `${i + 1}. Durchgang` : this.def.jumps > 1 ? `${i + 1}. Sprung` : 'Skispringen' })), R: StageInfo[] = races.map((race, i) => ({ kind: 'race', index: i, round: i, race, label: this.labelOf(race) }))
    this.stages = this.def.first === 'jump' ? [...J, ...R] : [...R, ...J]
    this.k = races[0] ? this.distanceOf(races[0]) / races[0].official : 1; if (this.def.id === 'elimination') this.k = 1
    const top = spec.entries.flatMap((e) => e.athletes).map((a) => 0.34 * a.skills.jumpPower + 0.26 * a.skills.jumpTech + 0.28 * a.skills.flight + 0.12 * a.skills.landing).sort((a, b) => b - a).slice(0, 5)
    this.gate = this.baseGate = juryGate(this.hill, spec.cond, top.reduce((a, b) => a + b, 0) / Math.max(1, top.length))
    for (const e of spec.entries) { const r = makeRng(hashSeed(spec.seed, e.id, 'wax')); this.wax[e.id] = e.isPlayer || r.chance(0.8) ? bestWax(spec.cond) : r.pick(['cold', 'universal', 'wet'] as WaxId[]) }
  }
  get current(): StageInfo | null { return this.stages[this.stage] ?? null }
  get done() { return this.stage >= this.stages.length }
  get scale() { return this.k }
  distanceOf(r: RaceDef): number { return r.legs ? r.legs[this.spec.length].reduce((a, b) => a + b, 0) : this.lapsOf(r) * this.courses[r.course]!.length }
  /** Laps in the rules count the 2.5 km loop. A shorter main loop is skied more often, six times 1.25 km at the Kulm. */
  lapsOf(r: RaceDef): number { const own = r.course === 0 ? Math.max(1, Math.round(2500 / this.courses[0]!.length)) : 1; return r.laps[this.spec.length] * own }
  /** Name with the distance that is really raced. */
  labelOf(r: RaceDef): string { const km = `${(this.distanceOf(r) / 1000).toFixed(1).replace(/\.0$/, '').replace('.', ',')} km`; return r.legs || r.advance || r.start === 'order' ? r.label : `${km} ${{ pursuit: 'Verfolgung', mass: 'Massenstart', interval: 'Einzelstart' }[r.start]}` }
  courseOf(r: RaceDef): Course { return r.legs && r.legs[this.spec.length].every((l) => l === 750 || l === 1500) ? this.courses[1]! : this.courses[r.course]! }

  // ---- shape of the day --------------------------------------------------------------------------------------
  /** Seeded form of the day. Same rule for everybody: consistency narrows the spread, nerves count under pressure. */
  dayForm(a: Athlete): { jump: number; xc: number } {
    let f = this.daily.get(a.id)
    if (!f) {
      const r = makeRng(hashSeed(this.spec.seed, a.id, 'day')), c = a.skills.consistency, nerve = this.spec.pressure * sk(a.skills.mental, 0.018, 0), s = this.spec.shape?.[a.id]
      f = { jump: (1 + r.gauss(0, sk(c, 0.046, 0.017)) - nerve) * (s?.jump ?? 1), xc: (1 + r.gauss(0, sk(c, 0.022, 0.0085)) - nerve * 0.4) * (s?.xc ?? 1) }
      this.daily.set(a.id, f)
    }
    return f
  }
  params(a: Athlete, player = false): JumperParams { return { skills: a.skills, massKg: a.massKg, form: this.dayForm(a).jump, assist: player ? this.spec.assist?.balance ?? 0 : 0 } }

  // ---- jumping -------------------------------------------------------------------------------------------------
  /** Start order: ranked athletes last. Team events jump in groups, second rounds in reverse order of the standings. */
  jumpOrder(): { entry: Entry; athlete: Athlete }[] {
    const st = this.current; if (!st || st.kind !== 'jump') return []
    let list = [...this.spec.entries].sort((a, b) => b.ranking - a.ranking)
    if (st.round > 0) { const s = this.jumpStandings().slice(0, this.def.cut); list = s.map((x) => x.entry).reverse() } else if (this.def.first === 'race') list = this.raceStandings().map((x) => x.entry).reverse()
    return Array.from({ length: this.def.team }, (_, g) => list.map((entry) => ({ entry, athlete: entry.athletes[g]! }))).flat().filter((q) => q.athlete)
  }
  jumpEnv(order: number, round = this.current?.round ?? 0): JumpEnv {
    const s = this.spec, w = windForStart(s.cond, s.seed + round * 977, order)
    return { hill: this.hill, wind: makeWind(w, hashSeed(s.seed, 'w', round, order)), gate: this.gate, rho: airDensity(s.cond), mu: snowFriction(s.cond), seed: hashSeed(s.seed, 'jump', round, order) }
  }
  scoring() { return { style: this.def.style, wind: true } }
  simulateJump(order: number, a: Athlete): { state: JumpState; score: JumpScore } {
    const env = this.jumpEnv(order), p = this.params(a), state = runJump(env, p, makePilot(env, p, makeRng(hashSeed(env.seed, 'pilot')), this.spec.pressure))
    return { state, score: scoreJump(state, this.hill.spec, env.seed, env.gate, this.scoring()) }
  }
  record(order: number, entry: Entry, athlete: Athlete, score: JumpScore) {
    let points = score.total
    if (this.def.id === 'elimination') { const d = score.crashed ? ELIM_DEDUCT.fall : score.telemark ? 0 : ELIM_DEDUCT.noTelemark; points = round1(Math.max(0, score.total - d * this.hill.spec.meterValue)) }
    this.jumps.push({ entry, athlete, score, order, gate: this.gate, round: this.current?.round ?? 0, points })
    // the jury reacts to jumps beyond the hill size and to a field that lands far too short
    const last = this.jumps.slice(-8)
    if (score.distance > this.hill.spec.hs + 1) this.gate = Math.max(0, this.gate - 2)
    else if (last.length === 8 && last.every((j) => j.gate === this.gate) && Math.max(...last.map((j) => j.score.distance)) < this.hill.spec.k - 6) this.gate = Math.min(this.hill.spec.gates - 1, this.gate + 1)
  }
  /** Simulates starters until `stop` returns true. Used before and after the player's own jump. */
  runJumps(from: number, stop: (e: Entry, a: Athlete) => boolean = () => false): number {
    const o = this.jumpOrder(); let i = from
    for (; i < o.length; i++) { const { entry, athlete } = o[i]!; if (stop(entry, athlete)) break; this.record(i, entry, athlete, this.simulateJump(i, athlete).score) }
    return i
  }
  jumpPoints(e: Entry): number { return round1(this.jumps.filter((j) => j.entry.id === e.id).reduce((n, j) => n + j.points, 0)) }
  jumpStandings(): Standing[] {
    const list = this.spec.entries.filter((e) => this.jumps.some((j) => j.entry.id === e.id)).map((entry) => ({ entry, points: this.jumpPoints(entry) })).sort((a, b) => b.points - a.points || a.entry.ranking - b.entry.ranking)
    let rank = 0; const best = list[0]?.points ?? 0
    return list.map((x, i) => { if (i === 0 || x.points !== list[i - 1]!.points) rank = i + 1; return { entry: x.entry, rank, points: x.points, jumpRank: rank, gap: this.gapFor(rank, best - x.points), raceTime: NaN, finish: NaN, dnf: false } })
  }
  private gapFor(rank: number, diff: number): number { return this.def.compact ? (COMPACT_GAPS[rank - 1] ?? 90) * this.k : diff * this.def.secPerPoint * this.k }
  finishJump() {
    if (this.current?.kind !== 'jump') return
    this.stage++; for (const s of this.jumpStandings()) this.startGaps[s.entry.id] = Math.round(s.gap * 10) / 10
    this.gate = this.baseGate; if (this.done) this.conclude()
  }

  // ---- racing ---------------------------------------------------------------------------------------------------------
  raceField(): { entry: Entry; startAt: number; grid: number }[] {
    const st = this.current; if (!st?.race) return []
    const alive = this.spec.entries.filter((e) => !this.eliminated[e.id]), mode = st.race.start
    if (mode === 'pursuit') { const s = alive.map((entry) => ({ entry, startAt: this.startGaps[entry.id] ?? 0 })).sort((a, b) => a.startAt - b.startAt); return s.map((x, i) => ({ ...x, grid: i % 3 })) }
    if (mode === 'order') { const prev = this.races.at(-1)!; const pos = (e: Entry) => prev.racers.find((r) => r.id === e.id)?.rank ?? 99; return [...alive].sort((a, b) => pos(a) - pos(b)).map((entry, i) => ({ entry, startAt: 0, grid: i })) }
    if (mode === 'interval') return [...alive].sort((a, b) => b.ranking - a.ranking).map((entry, i) => ({ entry, startAt: i * 15, grid: 1 }))
    return [...alive].sort((a, b) => a.ranking - b.ranking).map((entry, i) => ({ entry, startAt: 0, grid: i }))
  }
  buildRace(playerDrives = true): Race {
    const st = this.current!, rd = st.race!, s = this.spec, course = this.courseOf(rd), legs = rd.legs?.[s.length], distance = this.distanceOf(rd)
    const entries: EntrySpec[] = this.raceField().map(({ entry, startAt, grid }) => {
      const list = legs ? legs.map((dist, i) => ({ athlete: entry.athletes[i % entry.athletes.length]!, dist })) : [{ athlete: entry.athletes[0]!, dist: distance }], f = list.reduce((n, l) => n + this.dayForm(l.athlete).xc, 0) / list.length
      return { id: entry.id, legs: list, startAt, grid, form: f, wax: waxFactor(this.wax[entry.id] ?? 'universal', s.cond), isPlayer: playerDrives && entry.isPlayer, scheme: s.assist?.scheme }
    })
    const legLen = legs ? legs[0]! : distance
    return makeRace({ course, entries, distance, mu: snowFriction(s.cond), rho: airDensity(s.cond), wind: s.cond.wind.mean * 0.7, air: raceAir(s.cond), seed: hashSeed(s.seed, 'race', st.index), gridCols: rd.start === 'order' ? 1 : rd.start === 'mass' ? 5 : 3, reserveScale: clamp((legLen / 10000) ** 0.45, 0.4, 1), assist: { corner: s.assist?.corner ?? 0, rhythm: s.assist?.rhythm, carry: s.assist?.carry } })
  }
  simulateRace(): Race { const r = runRace(this.buildRace(false)); this.recordRace(r); return r }
  recordRace(race: Race) {
    const st = this.current!, rd = st.race!; this.races.push(race); const order = [...race.racers].sort((a, b) => a.finishTime - b.finishTime); order.forEach((r, i) => { r.rank = i + 1 })
    if (rd.advance) order.forEach((r, i) => { if (i >= rd.advance!) this.eliminated[r.id] = { stage: st.index, place: i + 1 } })
    this.stage++; if (this.done) this.conclude()
  }
  private times(race: Race, interval: boolean) { return [...race.racers].map((r) => ({ r, t: interval ? r.time : r.finishTime })).sort((a, b) => a.t - b.t) }
  /** Pure skiing times of the first race, the basis of the best-skier standing. */
  skiTimes(): { entry: Entry; time: number }[] { const race = this.races[0]; if (!race) return []; const by = new Map(this.spec.entries.map((e) => [e.id, e])); return race.racers.filter((r) => Number.isFinite(r.time)).map((r) => ({ entry: by.get(r.id)!, time: r.time })).sort((a, b) => a.time - b.time) }
  /** Standings after the race. For race-first formats points are converted and jump points added. */
  raceStandings(): Standing[] {
    const race = this.races.at(-1); if (!race) return []
    const byId = new Map(this.spec.entries.map((e) => [e.id, e])), jr = new Map(this.jumpStandings().map((s) => [s.entry.id, s])), interval = this.stages.find((s) => s.kind === 'race')?.race?.start === 'interval', T = this.times(race, interval), best = T[0]!.t
    if (this.def.first === 'race') {
      const list = T.map(({ r, t }) => { const entry = byId.get(r.id)!, behind = t - best, pts = round1(120 - (behind / this.k / 60) * RACE_POINTS_PER_MIN); return { entry, behind, t, pts, total: round1(pts + this.jumpPoints(entry)) } })
      const jumped = this.jumps.length > 0; if (jumped) list.sort((a, b) => b.total - a.total || a.t - b.t)
      return list.map((x, i) => ({ entry: x.entry, rank: i + 1, points: x.total, jumpRank: jr.get(x.entry.id)?.rank ?? 0, gap: jumped ? round1(list[0]!.total - x.total) : x.behind, raceTime: x.t, finish: x.t, dnf: false }))
    }
    const out: Standing[] = T.map(({ r, t }, i) => ({ entry: byId.get(r.id)!, rank: i + 1, points: this.jumpPoints(byId.get(r.id)!), jumpRank: jr.get(r.id)?.rank ?? 0, gap: t - best, raceTime: r.time, finish: t, dnf: !Number.isFinite(t) }))
    if (this.def.id === 'elimination') { const rest = Object.entries(this.eliminated).filter(([id]) => !out.some((o) => o.entry.id === id)).sort((a, b) => b[1].stage - a[1].stage || a[1].place - b[1].place); for (const [id, e] of rest) out.push({ entry: byId.get(id)!, rank: out.length + 1, points: this.jumpPoints(byId.get(id)!), jumpRank: jr.get(id)?.rank ?? 0, gap: NaN, raceTime: NaN, finish: NaN, dnf: false, note: `Aus in Runde ${e.stage + 1}` }) }
    return out
  }
  private conclude() { this.final = this.races.length ? this.raceStandings() : this.jumpStandings() }
  /** Live projection for race-first formats is not needed; for HUD use only. */
  standings(): Standing[] { return this.final.length ? this.final : this.races.length && (this.def.first === 'race' || this.current?.kind === 'race') ? this.raceStandings() : this.jumpStandings() }
  /** Runs everything that is left without a player. */
  simulateAll(): Standing[] { while (!this.done) { if (this.current!.kind === 'jump') { this.runJumps(this.jumpsDone()); this.finishJump() } else this.simulateRace() } return this.final }
  jumpsDone() { const r = this.current?.round ?? 0; return this.jumps.filter((j) => j.round === r).length }
}
/** Best sprint and split of a race for statistics. */
export const bestSplit = (race: Race): Racer | null => race.racers.reduce<Racer | null>((b, r) => (!b || r.time < b.time ? r : b), null)

export function individualEntries(list: Athlete[], playerId?: string, ranking?: Record<string, number>): Entry[] {
  const s = [...list].sort((a, b) => (ranking?.[a.id] ?? 900 - overall(a.skills)) - (ranking?.[b.id] ?? 900 - overall(b.skills)))
  return s.map((a, i) => ({ id: a.id, name: `${a.first} ${a.last}`, nation: a.nation, athletes: [a], bib: i + 1, isPlayer: a.id === playerId, ranking: i + 1 }))
}
/** National teams. The strongest line-up starts; the player's team always contains the player. */
export function teamEntries(all: Athlete[], size: number, genders: Gender[], max: number, player?: Athlete, second = true): Entry[] {
  const nations = [...new Set(all.map((a) => a.nation))], out: Entry[] = []
  for (const n of nations) for (let t = 0; t < (second ? 2 : 1); t++) {
    const used = new Set<string>(), pick = genders.slice(0, size).map((g, i) => { const c = all.filter((a) => a.nation === n && a.gender === g && !used.has(a.id)).sort((a, b) => overall(b.skills) - overall(a.skills)); const pl = t === 0 && player && player.nation === n && player.gender === g && !used.has(player.id) && genders.slice(i + 1, size).every((q) => q !== g) ? c.find((a) => a.id === player.id) : undefined; const q = pl ?? c[t * genders.filter((x) => x === g).length] ?? undefined; if (q) used.add(q.id); return q })
    if (pick.some((p) => !p)) continue
    const athletes = pick as Athlete[]; out.push({ id: `${n}${t ? '-2' : ''}`, name: n + (t ? ' II' : ''), nation: n, athletes, bib: 0, isPlayer: !!player && athletes.some((a) => a.id === player.id), ranking: 0 })
  }
  const str = (e: Entry) => e.athletes.reduce((s, a) => s + overall(a.skills), 0)
  let list = out.sort((a, b) => str(b) - str(a)); const mine = list.find((e) => e.isPlayer); list = list.slice(0, max); if (mine && !list.includes(mine)) list[list.length - 1] = mine
  return list.map((e, i) => ({ ...e, bib: i + 1, ranking: i + 1 }))
}
