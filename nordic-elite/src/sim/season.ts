import { originOf } from '../data/athletes/index.ts'
import { ageAthlete, makeAthlete, makeRoster, strongFirst } from '../data/roster.ts'
import { FORMATS, pointsFor, type FormatId, type LengthId } from '../data/rules.ts'
import { HOME_VENUES, REAL_VENUES, VENUES, rollConditions, venueById } from '../data/venues.ts'
import type { PlayerControl } from './assist.ts'
import { type Athlete, type Gender } from './athlete.ts'
import { Competition, individualEntries, teamEntries, type BibRole, type Standing } from './competition.ts'
import { hashSeed, makeRng } from './rng.ts'

/** Calendars, standings and series. Used by the World Cup mode, tournaments and the career. */
export type CupId = 'world' | 'conti' | 'junior' | 'nation' | 'champ' | 'jchamp' | 'tour' | 'custom'
export interface SeasonEvent { id: string; week: number; cup: CupId; name: string; venue: string; hill: number; format: FormatId; night?: boolean; seed: number; done?: boolean; winner?: string; podium?: string[]; myRank?: number }
export const CUP_NAME: Record<CupId, string> = { world: 'Weltcup', conti: 'Kontinentalcup', junior: 'Juniorencup', nation: 'Nationale Meisterschaft', champ: 'Weltmeisterschaft', jchamp: 'Junioren-WM', tour: 'Seefeld-Triple', custom: 'Turnier' }
export const RACE_WEEK0 = 9       // first competition week of a season (end of November)
export const SEASON_WEEKS = 26

const ev = (seed: number, week: number, cup: CupId, venue: string, hill: number, format: FormatId, name?: string, night?: boolean): SeasonEvent => ({ id: `${cup}-${week}-${venue}-${format}`, week, cup, venue, hill, format, night, seed: hashSeed(seed, cup, week, venue, format), name: name ?? `${CUP_NAME[cup]} ${venueById(venue).place}` })
/** World Cup calendar on real hills. Order and weeks follow the FIS draft calendar 2026/27 (docs/VENUES.md); formats, championships, the final and the return to the Kulm (flown on 27 February 2026) are choices of the game. */
export function worldCalendar(seed: number, year: number): SeasonEvent[] {
  const w = RACE_WEEK0 + 1, c: SeasonEvent[] = [
    ev(seed, w, 'world', 'ruka', 0, 'gundersen', 'Weltcup-Auftakt Ruka'), ev(seed, w + 1, 'world', 'granasen', 1, 'compact'), ev(seed, w + 2, 'world', 'fiemme', 1, 'mass'), ev(seed, w + 3, 'world', 'ramsau', 0, 'gundersen'),
    ev(seed, w + 6, 'world', 'oberstdorf', 0, 'compact'), ev(seed, w + 7, 'world', 'lillehammer', 0, 'gundersen', undefined, true), ev(seed, w + 8, 'world', 'schonach', 0, 'gundersen', 'Weltcup Schonach, Schwarzwaldpokal'),
    ev(seed, w + 9, 'tour', 'seefeld', 0, 'compact', 'Seefeld-Triple, 1. Tag'), ev(seed, w + 9, 'tour', 'seefeld', 0, 'gundersen', 'Seefeld-Triple, 2. Tag'), ev(seed, w + 9, 'tour', 'seefeld', 0, 'gundersen2', 'Seefeld-Triple, Finale'),
    ev(seed, w + 10, 'world', 'lakeplacid', 1, 'prolog'), ev(seed, w + 14, 'world', 'kulm', 0, 'compact', 'Skifliegen am Kulm'), ev(seed, w + 15, 'world', 'granasen', 0, 'gundersen', 'Weltcup-Finale Trondheim'),
  ]
  if (year % 2 === 0) { const v = champVenue(year / 2); c.push(ev(seed, w + 12, 'champ', v, 1, 'gundersen', 'WM Normalschanze'), ev(seed, w + 13, 'champ', v, 0, 'gundersen', 'WM Großschanze')) } else c.push(ev(seed, w + 12, 'world', 'lakeplacid', 0, 'elimination'), ev(seed, w + 13, 'world', 'fiemme', 0, 'gundersen'))
  return c.sort((a, b) => a.week - b.week)
}
/** Championships need two hills. The hosts are chosen by the game, not by the FIS. */
const champVenue = (n: number) => { const l = REAL_VENUES.filter((v) => v.hills.length > 1); return l[Math.abs(n) % l.length]!.id }
export const contiCalendar = (seed: number): SeasonEvent[] => ([['oberwaldau', 0, 'gundersen'], ['adlerjoch', 1, 'mass'], ['skarvdal', 1, 'gundersen'], ['planjava', 1, 'compact'], ['yukigamine', 1, 'gundersen'], ['lumivaara', 1, 'gundersen'], ['oberwaldau', 0, 'compact'], ['adlerjoch', 1, 'gundersen'], ['skarvdal', 1, 'mass'], ['planjava', 1, 'gundersen']] as [string, number, FormatId][]).map(([v, h, f], i) => ev(seed, RACE_WEEK0 + 1 + i + (i > 4 ? 2 : 0), 'conti', v, h, f))
export const juniorCalendar = (seed: number): SeasonEvent[] => [...([['oberwaldau', 1, 'gundersen'], ['lumivaara', 1, 'compact'], ['adlerjoch', 1, 'gundersen'], ['oberwaldau', 1, 'mass'], ['yukigamine', 1, 'gundersen'], ['skarvdal', 1, 'gundersen'], ['planjava', 1, 'compact'], ['oberwaldau', 0, 'gundersen']] as [string, number, FormatId][]).map(([v, h, f], i) => ev(seed, RACE_WEEK0 + 1 + i + (i > 3 ? 3 : 0), 'junior', v, h, f)), ev(seed, RACE_WEEK0 + 6, 'jchamp', 'adlerjoch', 1, 'gundersen', 'Junioren-WM Sankt Veitlach')]
export const nationalEvent = (seed: number, nation: string): SeasonEvent => { const v = HOME_VENUES.find((q) => q.nation === nation) ?? VENUES.find((q) => q.nation === nation) ?? HOME_VENUES[2]!; return ev(seed, RACE_WEEK0 - 1, 'nation', v.id, 1, 'gundersen', `Nationale Meisterschaft ${v.place}`) }

export type Points = Record<string, number>
export const isJunior = (a: Athlete, year: number) => year - a.birthYear <= 20
export const tableOf = (p: Points) => Object.entries(p).sort((a, b) => b[1] - a[1]).map(([id, points], i) => ({ id, points, rank: i + 1 }))

/** Who starts where. The player is always part of the field of their own events. */
export function fieldFor(cup: CupId, roster: Athlete[], gender: Gender, year: number, size: number, player?: Athlete, nation?: string): Athlete[] {
  const g = roster.filter((a) => a.gender === gender), srt = [...g].sort(strongFirst), sen = srt.filter((a) => !isJunior(a, year)); let l: Athlete[]
  if (cup === 'junior' || cup === 'jchamp') l = srt.filter((a) => isJunior(a, year) && originOf(a.id) === 'fictional').slice(0, size)
  else if (cup === 'nation') { l = srt.filter((a) => a.nation === nation).slice(0, 24); const r = makeRng(hashSeed(year, nation ?? '', 'locals')); const taken = new Set(l.map((a) => a.first + a.last)); while (l.length < 24) l.push(makeAthlete(r, `loc-${nation}-${l.length}`, nation!, gender, 58 - l.length * 0.7, year - 22, taken)) }
  else if (cup === 'conti') { const top = Math.min(24, Math.max(0, srt.length - size)); l = srt.slice(top, top + size) } else l = [...sen, ...srt.filter((a) => isJunior(a, year))].sort(strongFirst).slice(0, size)
  if (player && player.gender === gender) l = [player, ...l.filter((a) => a.id !== player.id)].slice(0, Math.max(l.length, 1))
  return l
}
/** Points for the best jump result and the best skiing time of every individual event. */
export interface Trophies { jump: Points; ski: Points }
export const newTrophies = (): Trophies => ({ jump: {}, ski: {} })
export function addTrophies(t: Trophies, comp: Competition) {
  if (comp.def.team > 1) return
  const add = (p: Points, ids: string[]) => ids.forEach((id, i) => { const n = pointsFor(i + 1, false); if (n) p[id] = (p[id] ?? 0) + n })
  add(t.jump, comp.jumpStandings().map((s) => s.entry.id))
  add(t.ski, comp.skiTimes().map((s) => s.entry.id))
}
/** The overall leader's bib outranks the other two; those then pass to the next in the table. */
export function bibRoles(ranking?: Points, t?: Trophies): Record<string, BibRole> {
  const out: Record<string, BibRole> = {}, first = (p: Points | undefined, role: BibRole) => { const x = p && tableOf(p).find((q) => !out[q.id]); if (x) out[x.id] = role }
  first(ranking, 'leader'); first(t?.jump, 'jumper'); first(t?.ski, 'skier'); return out
}
export interface EventContext { year: number; roster: Athlete[]; gender: Gender; player?: Athlete; length: LengthId; ranking?: Points; trophies?: Trophies; shape?: Record<string, { jump: number; xc: number }>; assist?: PlayerControl; size?: number; level?: number }
export function eventCompetition(e: SeasonEvent, cx: EventContext): Competition {
  const v = venueById(e.venue), d = FORMATS[e.format], rk: Points = {}; if (cx.ranking) tableOf(cx.ranking).forEach((x) => { rk[x.id] = x.rank })
  const lift = (a: Athlete): Athlete => (!cx.level || a.id === cx.player?.id ? a : { ...a, skills: Object.fromEntries(Object.entries(a.skills).map(([k, x]) => [k, Math.max(10, Math.min(99, x + cx.level!))])) as unknown as Athlete['skills'] })
  const size = Math.min(cx.size ?? d.field, d.field), roster = cx.roster.map(lift), entries = d.team > 1
    ? teamEntries(roster.filter((a) => a.id !== cx.player?.id).concat(cx.player ?? []), d.team, d.genders ?? Array(d.team).fill(cx.gender) as Gender[], d.field, cx.player)
    : individualEntries(fieldFor(e.cup, roster, cx.gender, cx.year, size, cx.player, cx.player?.nation), cx.player?.id, rk)
  const roles = bibRoles(cx.ranking, cx.trophies); for (const q of entries) if (d.team === 1 && roles[q.id]) q.role = roles[q.id]
  return new Competition({ id: e.id, name: e.name, venue: v, hillIndex: Math.min(e.hill, v.hills.length - 1), format: e.format, gender: d.genders ? 'x' : cx.gender, length: cx.length, seed: e.seed, cond: rollConditions(v, e.seed, e.night), entries, pressure: { world: 0.6, tour: 0.7, champ: 1, jchamp: 0.8, nation: 0.4, conti: 0.4, junior: 0.3, custom: 0.4 }[e.cup], shape: cx.shape, assist: cx.assist })
}
/** Adds World Cup points. Teams score for the nations cup, individuals for both. */
export function addPoints(p: Points, nations: Points, res: Standing[], team: boolean) {
  for (const s of res) { const n = pointsFor(s.rank, team); if (!n) continue; if (!team) p[s.entry.id] = (p[s.entry.id] ?? 0) + n; nations[s.entry.nation] = (nations[s.entry.nation] ?? 0) + n }
}

/** A run of events with one table: World Cup season, championships, tour or a tournament put together by the player. */
export interface Series { id: string; name: string; kind: 'world' | 'champ' | 'tour' | 'custom'; year: number; seed: number; gender: Gender; athleteId: string; events: SeasonEvent[]; points: Points; nations: Points; trophies?: Trophies; medals: Record<string, [number, number, number]>; index: number; length: LengthId; results: { event: string; rank: number }[]; realField?: boolean }
export function makeSeries(kind: Series['kind'], o: { seed: number; year: number; athlete: Athlete; length: LengthId; events?: { venue: string; hill: number; format: FormatId }[]; name?: string }): Series {
  const { seed, year, athlete } = o
  const champ = (): SeasonEvent[] => { const v = champVenue(hashSeed(seed)); return [ev(seed, 1, 'champ', v, 1, 'gundersen', 'WM Normalschanze'), ev(seed, 2, 'champ', v, 1, 'mass', 'WM Massenstart'), ev(seed, 3, 'champ', v, 1, 'mixed', 'WM Mixed Team'), ev(seed, 4, 'champ', v, 0, 'gundersen', 'WM Großschanze'), ev(seed, 5, 'champ', v, 0, 'team', 'WM Team')] }
  const events = kind === 'world' ? worldCalendar(seed, year) : kind === 'champ' ? champ() : kind === 'tour' ? worldCalendar(seed, year).filter((e) => e.cup === 'tour') : (o.events ?? []).map((e, i) => ({ ...ev(seed, i + 1, 'custom', e.venue, e.hill, e.format, `${i + 1}. Wettbewerb, ${venueById(e.venue).place}`), id: `custom-${i}` }))
  return { id: `${kind}-${seed.toString(36)}`, name: o.name ?? ({ world: `Weltcup ${year}/${String(year + 1).slice(2)}`, champ: 'Weltmeisterschaft', tour: 'Seefeld-Triple', custom: 'Eigenes Turnier' })[kind], kind, year, seed, gender: athlete.gender, athleteId: athlete.id, events, points: {}, nations: {}, trophies: newTrophies(), medals: {}, index: 0, length: o.length, results: [], realField: true }
}
export function bookSeries(s: Series, comp: Competition): Series {
  const n: Series = structuredClone(s), e = n.events[n.index]!, res = comp.final, team = comp.def.team > 1
  addPoints(n.points, n.nations, res, team); addTrophies((n.trophies ??= newTrophies()), comp); e.done = true; e.winner = res[0]!.entry.name; e.podium = res.slice(0, 3).map((r) => r.entry.id); const me = res.find((r) => r.entry.isPlayer); e.myRank = me?.rank
  if (me) n.results.push({ event: e.id, rank: me.rank }); if (e.cup === 'champ') res.slice(0, 3).forEach((r, i) => { const m = (n.medals[r.entry.nation] ??= [0, 0, 0]); m[i]!++ }); n.index++; return n
}
export function nextRoster(roster: Athlete[], year: number, seed: number, keep?: string): Athlete[] {
  const out: Athlete[] = [], fresh = makeRoster(hashSeed(seed, year), year, { real: false })
  for (const a of roster) { if (a.id === keep) { out.push(a); continue } const r = makeRng(hashSeed(seed, year, a.id)), age = year - a.birthYear; if (age > 30 && r.chance((age - 30) * 0.16)) { const j = fresh.find((q) => q.gender === a.gender && isJunior(q, year) && !out.some((o) => o.first === q.first && o.last === q.last) && !roster.some((o) => o.first === q.first && o.last === q.last)); if (j) { out.push({ ...j, id: `${a.id.split('~')[0]}~${year}` }); continue } } out.push(ageAthlete(a, year, r)) }
  return out
}
