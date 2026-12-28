import { makeRoster } from '../data/roster.ts'
import { pointsFor, type FormatId, type LengthId } from '../data/rules.ts'
import { SKILL_KEYS, overall, type Athlete, type Gender, type Look, type Skills } from './athlete.ts'
import type { Competition } from './competition.ts'
import { clamp } from './math.ts'
import { hashSeed, makeRng } from './rng.ts'
import { SEASON_WEEKS, addPoints, addTrophies, contiCalendar, eventCompetition, juniorCalendar, nationalEvent, newTrophies, nextRoster, tableOf, worldCalendar, type CupId, type Points, type SeasonEvent, type Trophies } from './season.ts'

export type Tier = 'junior' | 'conti' | 'world'
export const TIER_NAME: Record<Tier, string> = { junior: 'Junioren', conti: 'Kontinentalcup', world: 'Weltcup' }
export type AreaId = 'tech' | 'takeoff' | 'flight' | 'landing' | 'endurance' | 'sprint' | 'strength' | 'regen'
export const AREAS: Record<AreaId, { name: string; text: string; gain: Partial<Record<keyof Skills, number>>; load: number }> = {
  tech: { name: 'Sprungtechnik', text: 'Anfahrt, Öffnen der Ski, Ruhe im System', gain: { jumpTech: 1, consistency: 0.45 }, load: 9 },
  takeoff: { name: 'Absprung', text: 'Timing und Druck vom Schanzentisch', gain: { jumpPower: 0.7, jumpTech: 0.45 }, load: 11 },
  flight: { name: 'Flug', text: 'Windkanal und Flugbalance', gain: { flight: 1, mental: 0.25 }, load: 9 },
  landing: { name: 'Landung', text: 'Telemark und Gleichgewicht', gain: { landing: 1.1, consistency: 0.25 }, load: 8 },
  endurance: { name: 'Langlauf-Ausdauer', text: 'Lange Einheiten im Grundtempo', gain: { endurance: 1, xcSpeed: 0.55 }, load: 13 },
  sprint: { name: 'Sprint', text: 'Intervalle und Zielsprints', gain: { sprint: 0.95, xcTech: 0.55, mental: 0.15 }, load: 13 },
  strength: { name: 'Kraft', text: 'Beine, Rumpf, Doppelstock', gain: { jumpPower: 0.65, xcSpeed: 0.55, sprint: 0.2 }, load: 12 },
  regen: { name: 'Regeneration', text: 'Schlaf, Physio, lockeres Rollen', gain: { mental: 0.12 }, load: -26 },
}
export interface CareerResult { year: number; week: number; cup: CupId; event: string; venue: string; format: FormatId; rank: number; jumpRank: number; distance: number; points: number; field: number }
export interface GoalState { id: string; text: string; need: number; have: number; done: boolean; season: boolean; reward: number }
export interface Career {
  v: 1; seed: number; year: number; week: number; tier: Tier; athlete: Athlete; club: string; bib: number; helmet: number; roster: Athlete[]
  form: number; fatigue: number; plan: [AreaId, AreaId, AreaId]; xp: number
  events: SeasonEvent[]; cups: Partial<Record<CupId, Points>>; nations: Points; trophies?: Trophies
  results: CareerResult[]; goals: GoalState[]; honours: { year: number; text: string; kind: 'gold' | 'silver' | 'bronze' | 'cup' | 'step' }[]
  news: { year: number; week: number; text: string }[]; bests: { distance: number; hill: string; total: number; race: number }; history: { year: number; tier: Tier; rank: number; points: number; ov: number }[]; length: LengthId; drill?: { k: string; n: number }
}
export interface NewAthlete { first: string; last: string; nation: string; gender: Gender; look: Look; club: string; bib: number; helmet: number; focus: 'jump' | 'xc' | 'even'; length: LengthId }
export const levelOf = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 60))
export const levelSpan = (l: number): [number, number] => [60 * (l - 1) ** 2, 60 * l ** 2]
const LONG: Omit<GoalState, 'have' | 'done'>[] = [
  { id: 'podium', text: 'Erstes Podium im Weltcup', need: 1, season: false, reward: 150 }, { id: 'win', text: 'Erster Weltcupsieg', need: 1, season: false, reward: 250 }, { id: 'wins10', text: 'Zehn Weltcupsiege', need: 10, season: false, reward: 600 },
  { id: 'champ', text: 'Weltmeister oder Weltmeisterin werden', need: 1, season: false, reward: 500 }, { id: 'tour', text: 'Das Seefeld-Triple gewinnen', need: 1, season: false, reward: 400 }, { id: 'cup', text: 'Den Gesamtweltcup gewinnen', need: 1, season: false, reward: 800 }, { id: 'far', text: 'Über 150 Meter springen', need: 150, season: false, reward: 200 },
]
const seasonGoals = (t: Tier, year: number): GoalState[] => (({
  junior: [['top10', 'Drei Top-10-Plätze im Juniorencup', 3, 60], ['pod', 'Ein Podium im Juniorencup', 1, 90], ['cup10', 'Juniorencup in den Top 10 beenden', 1, 120]],
  conti: [['top10', 'Drei Top-10-Plätze im Kontinentalcup', 3, 80], ['pod', 'Zwei Podien im Kontinentalcup', 2, 130], ['cup10', 'Gesamtwertung in den Top 3 beenden', 1, 180]],
  world: [['pts', 'Fünfmal Weltcuppunkte holen', 5, 80], ['top10', 'Drei Top-10-Plätze im Weltcup', 3, 140], ['cup10', 'Gesamtweltcup in den Top 10 beenden', 1, 220]],
} as Record<Tier, [string, string, number, number][]>)[t]).map(([id, text, need, reward]) => ({ id: `${id}-${year}`, text, need, have: 0, done: false, season: true, reward }))

export function newCareer(o: NewAthlete, seed: number, year = 2026): Career {
  const roster = makeRoster(seed, year), r = makeRng(hashSeed(seed, 'me')), b = 52, d = o.focus === 'jump' ? 5 : o.focus === 'xc' ? -5 : 0, s = {} as Skills
  for (const k of SKILL_KEYS) { const jump = ['jumpPower', 'jumpTech', 'flight', 'landing'].includes(k), mind = k === 'consistency' || k === 'mental'; s[k] = Math.round(b + (mind ? 0 : jump ? d : -d) + r.range(-2, 2)) }
  const athlete: Athlete = { id: 'me', first: o.first, last: o.last, nation: o.nation, gender: o.gender, birthYear: year - 17, massKg: Math.round((o.gender === 'm' ? 62 : 52) + o.look.build * 7), skills: s, potential: 97, style: 'pack', look: o.look, club: o.club }
  const c: Career = { v: 1, seed, year, week: 1, tier: 'junior', athlete, club: o.club, bib: o.bib, helmet: o.helmet, roster, form: 45, fatigue: 10, plan: ['tech', 'endurance', 'regen'], xp: 0, events: [], cups: {}, nations: {}, results: [], goals: [], honours: [], news: [], bests: { distance: 0, hill: '', total: 0, race: 0 }, history: [], length: o.length }
  c.goals = [...seasonGoals('junior', year), ...LONG.map((g) => ({ ...g, have: 0, done: false }))]; c.events = calendarFor(c); c.news.push({ year, week: 1, text: `${o.club} nimmt ${o.first} ${o.last} in den Kader auf. Erstes Ziel: der Juniorencup.` }); return c
}
/** All events of the season. The player starts in those of their tier; the others run in the background. */
export function calendarFor(c: Career): SeasonEvent[] { const s = hashSeed(c.seed, c.year); return [nationalEvent(s, c.athlete.nation), ...worldCalendar(s, c.year), ...contiCalendar(s), ...juniorCalendar(s)].sort((a, b) => a.week - b.week) }
export const age = (c: Career) => c.year - c.athlete.birthYear
export function playable(c: Career, e: SeasonEvent): boolean {
  if (e.cup === 'nation') return true
  if (e.cup === 'jchamp') return age(c) <= 20
  return ({ junior: ['junior'], conti: ['conti'], world: ['world', 'tour', 'champ'] } as Record<Tier, CupId[]>)[c.tier].includes(e.cup)
}
export const nextEvent = (c: Career): SeasonEvent | null => c.events.find((e) => !e.done && e.week >= c.week && playable(c, e)) ?? null
export const cupOf = (t: Tier): CupId => (t === 'world' ? 'world' : t)
export const myCupRank = (c: Career): number | null => { const t = tableOf(c.cups[cupOf(c.tier)] ?? {}); return t.find((x) => x.id === 'me')?.rank ?? null }
/** Race-day multipliers from form and fatigue: at most about two percent each way. */
export const shapeOf = (c: Career) => { const q = 1 + (c.form - 50) * 0.00042 - Math.max(0, c.fatigue - 25) * 0.00045; return { jump: q, xc: q } }

export function train(c: Career, quality = 1): { gains: Partial<Record<keyof Skills, number>> } {
  const gains: Partial<Record<keyof Skills, number>> = {}, r = makeRng(hashSeed(c.seed, c.year, c.week, 'train')), tired = 1 - clamp((c.fatigue - 30) / 90, 0, 0.75), young = clamp(1.35 - (age(c) - 17) * 0.045, 0.45, 1.35); let load = 0
  c.plan.forEach((id, i) => { const a = AREAS[id], again = c.plan.slice(0, i).filter((q) => q === id).length; load += a.load; for (const [k, g] of Object.entries(a.gain) as [keyof Skills, number][]) { const head = clamp((c.athlete.potential + 2 - c.athlete.skills[k]) / 45, 0.04, 1); gains[k] = (gains[k] ?? 0) + g * 0.74 * head * tired * young * quality * (1 - again * 0.25) * r.range(0.8, 1.2) } })
  for (const [k, g] of Object.entries(gains) as [keyof Skills, number][]) c.athlete.skills[k] = Math.min(99, c.athlete.skills[k] + g)
  c.fatigue = clamp(c.fatigue + load * 0.62 - 9, 0, 100); const target = c.fatigue > 65 ? 25 : c.fatigue > 45 ? 48 : load > 24 ? 66 : load > 0 ? 74 : 58; c.form = clamp(c.form + (target - c.form) * 0.28, 5, 98); return { gains }
}
const goal = (c: Career, id: string, n: number, abs = false) => { const g = c.goals.find((q) => (q.season ? q.id === `${id}-${c.year}` : q.id === id)); if (!g || g.done) return; g.have = abs ? Math.max(g.have, n) : g.have + n; if (g.have >= g.need) { g.done = true; c.xp += g.reward; c.news.unshift({ year: c.year, week: c.week, text: `Ziel erreicht: ${g.text}` }) } }

export function bookEvent(c0: Career, e0: SeasonEvent, comp: Competition): Career {
  const c: Career = structuredClone(c0), e = c.events.find((q) => q.id === e0.id)!, res = comp.final, me = res.find((s) => s.entry.isPlayer), team = comp.def.team > 1
  e.done = true; e.winner = res[0]!.entry.name; e.podium = res.slice(0, 3).map((s) => s.entry.name); e.myRank = me?.rank
  const cup = (c.cups[e.cup] ??= {}); addPoints(cup, c.nations, res, team); if (e.cup === 'tour') addPoints((c.cups.world ??= {}), {}, res, team); if (e.cup === 'world' || e.cup === 'tour') addTrophies((c.trophies ??= newTrophies()), comp)
  if (me) {
    const js = comp.jumps.filter((j) => j.entry.isPlayer), far = Math.max(0, ...js.map((j) => j.score.distance)), n = res.length
    c.results.push({ year: c.year, week: e.week, cup: e.cup, event: e.name, venue: e.venue, format: e.format, rank: me.rank, jumpRank: me.jumpRank, distance: far, points: pointsFor(me.rank, team), field: n }); if (c.results.length > 400) c.results.shift()
    c.xp += Math.round(20 + Math.max(0, 41 - me.rank) * ({ junior: 1, conti: 1.6, world: 3, tour: 3, champ: 4, jchamp: 2, nation: 1, custom: 1 })[e.cup]); c.fatigue = clamp(c.fatigue + 11, 0, 100)
    if (far > c.bests.distance) { c.bests.distance = far; c.bests.hill = comp.hill.spec.name } c.bests.total = Math.max(c.bests.total, ...js.map((j) => j.score.total)); goal(c, 'far', far, true)
    const mental = me.rank <= 3 ? 0.5 : me.rank <= 10 ? 0.25 : 0.1; c.athlete.skills.mental = Math.min(99, c.athlete.skills.mental + mental)
    const top = ['world', 'tour'].includes(e.cup); if (e.cup === cupOf(c.tier) || (c.tier === 'world' && e.cup === 'tour')) { if (me.rank <= 10) goal(c, 'top10', 1); if (me.rank <= 3) goal(c, 'pod', 1); if (me.rank <= 40) goal(c, 'pts', 1) }
    if (top && me.rank <= 3) goal(c, 'podium', 1); if (top && me.rank === 1) { goal(c, 'win', 1); goal(c, 'wins10', 1) }
    const medal = (['gold', 'silver', 'bronze'] as const)[me.rank - 1]; if (medal && ['champ', 'jchamp', 'nation'].includes(e.cup)) c.honours.unshift({ year: c.year, text: `${['Gold', 'Silber', 'Bronze'][me.rank - 1]}, ${e.name}`, kind: medal }); else if (me.rank === 1) c.honours.unshift({ year: c.year, text: `Sieg, ${e.name}`, kind: 'cup' })
    if (e.cup === 'champ' && me.rank === 1) goal(c, 'champ', 1)
    c.news.unshift({ year: c.year, week: e.week, text: me.rank === 1 ? `Sieg in ${comp.spec.venue.place}! ${c.athlete.last} gewinnt ${e.name}.` : me.rank <= 3 ? `Podium: Platz ${me.rank} bei ${e.name}.` : `Platz ${me.rank} bei ${e.name}. Es gewinnt ${e.winner}.` })
  } else c.news.unshift({ year: c.year, week: e.week, text: `${e.name}: ${e.winner} gewinnt.` })
  if (e.cup === 'tour' && !c.events.some((q) => q.cup === 'tour' && !q.done)) { const t = tableOf(c.cups.tour ?? {}), w = t[0]; if (w?.id === 'me') { c.honours.unshift({ year: c.year, text: 'Gesamtsieg Seefeld-Triple', kind: 'cup' }); goal(c, 'tour', 1) } }
  c.news = c.news.slice(0, 40); return c
}
/** Runs the events of the week in which the player does not start. Headless, same simulation. */
export function backgroundEvents(c: Career): SeasonEvent[] { return c.events.filter((e) => !e.done && e.week <= c.week && !playable(c, e) && e.cup !== 'jchamp') }
export const simulateEvent = (c: Career, e: SeasonEvent) => { const comp = eventCompetition(e, { year: c.year, roster: c.roster, gender: c.athlete.gender, length: 'short', ranking: c.cups[e.cup === 'tour' ? 'world' : e.cup], trophies: ['world', 'tour'].includes(e.cup) ? c.trophies : undefined }); comp.simulateAll(); return comp }
/** Ends the week. Returns the skill gains and whether a new season has begun. */
export function advanceWeek(c0: Career, quality = c0.drill?.k === `${c0.year}-${c0.week}` && c0.drill.n >= 3 ? 1.2 : 1): { career: Career; gains: Partial<Record<keyof Skills, number>>; newSeason: boolean } {
  const c: Career = structuredClone(c0); for (const e of c.events) if (!e.done && e.week <= c.week && playable(c, e)) { e.done = true; e.winner = undefined }
  const { gains } = train(c, quality); c.week++; let newSeason = false; if (c.week > SEASON_WEEKS) { endSeason(c); newSeason = true } return { career: c, gains, newSeason }
}
function endSeason(c: Career) {
  const cup = cupOf(c.tier), rank = myCupRank(c) ?? 99, pts = c.cups[cup]?.me ?? 0; c.history.push({ year: c.year, tier: c.tier, rank, points: pts, ov: overall(c.athlete.skills) })
  if (rank <= (c.tier === 'conti' ? 3 : 10)) goal(c, 'cup10', 1); if (rank <= 3) c.honours.unshift({ year: c.year, text: `${rank}. Platz ${TIER_NAME[c.tier]}-Gesamtwertung`, kind: (['gold', 'silver', 'bronze'] as const)[rank - 1]! }); if (c.tier === 'world' && rank === 1) goal(c, 'cup', 1)
  const podiums = c.results.filter((r) => r.year === c.year && r.cup === cup && r.rank <= 3).length, old = c.tier
  if (c.tier === 'junior' && (rank <= 10 || age(c) >= 20)) c.tier = 'conti'; else if (c.tier === 'conti' && (rank <= 3 || podiums >= 2)) c.tier = 'world'; else if (c.tier === 'world' && rank > 40) c.tier = 'conti'
  c.year++; c.week = 1; c.roster = nextRoster(c.roster, c.year, c.seed); c.fatigue = 8; c.form = 45; c.cups = {}; c.nations = {}; c.trophies = newTrophies()
  const a = age(c); if (a >= 31) for (const k of ['jumpPower', 'sprint', 'xcSpeed', 'endurance'] as const) c.athlete.skills[k] = Math.max(30, c.athlete.skills[k] - (a - 30) * 0.7)
  c.goals = [...seasonGoals(c.tier, c.year), ...c.goals.filter((g) => !g.season)]; c.events = calendarFor(c)
  if (c.tier !== old) { const up = old === 'junior' || c.tier === 'world'; c.news.unshift({ year: c.year, week: 1, text: up ? `Aufstieg: ab dieser Saison im ${TIER_NAME[c.tier]}.` : 'Zurück in den Kontinentalcup. Zwei Podien oder die Top 3 bringen den Weltcupplatz zurück.' }); if (up) c.honours.unshift({ year: c.year, text: `Aufstieg in den ${TIER_NAME[c.tier]}`, kind: 'step' }) } else c.news.unshift({ year: c.year, week: 1, text: `Neue Saison ${c.year}/${String(c.year + 1).slice(2)}. Die Vorbereitung beginnt.` })
}
export const weekLabel = (year: number, w: number) => { const d = new Date(year, 8, 21 + (w - 1) * 7); return d.toLocaleDateString('de-AT', { day: 'numeric', month: 'long' }) }
