import { pointsAtK } from '../sim/hill.ts'
import { nationByCode } from '../data/nations.ts'
import { venueById } from '../data/venues.ts'
import type { AthleteOptions } from '../render/athlete/AthleteModel.ts'
import { suitsReady } from '../render/athlete/suits.ts'
import { jumpOptions, raceOptions } from '../input/levels.ts'
import { splitTape } from '../sim/replay.ts'
import type { Part } from '../render/world/realgeo.ts'
import type { Athlete } from '../sim/athlete.ts'
import { bookEvent } from '../sim/career.ts'
import { Competition, type BibRole, type JumpRow, type Standing } from '../sim/competition.ts'
import { TAKEOFF_TIME } from '../sim/jump.ts'
import { bookSeries } from '../sim/season.ts'
import { TRIAL_ATHLETE, betterThan, jumpTrial, parseBoard, raceTrial, trialConditions, type BoardInfo } from '../sim/trial.ts'
import { addScore, addStats, game, type SessionCtx } from '../state/store.ts'
import { director } from './director.ts'
import { finishRoom, liveField, setStartHandler, type RoomView } from '../net/live.ts'
import { bibStyle } from './bibs.ts'
import { emit } from './events.ts'
import { JumpPlay } from './JumpPlay.ts'
import { RacePlay } from './RacePlay.ts'

/** Moves a competition through its stages: briefing, jumps, results, race, ceremony, booking. */
const S = () => game().session!
const upd = (p: Partial<NonNullable<ReturnType<typeof game>['session']>>) => { const s = game().session; if (s) game().set({ session: { ...s, ...p }, v: game().v + 1 }) }
export const look = (a: Athlete, outfit: 'jump' | 'xc', bib: number | string, role?: BibRole, team = false): AthleteOptions => ({ gender: a.gender, outfit, kit: kitOf(a), look: a.look, bib, bibStyle: bibStyle(a.nation, role, team) })
export const HELMETS = ['', '#f3f4f6', '#17191d', '#b8182a', '#1d4f8f', '#e0b31f', '#17744f', '#c9682a']
export const HELMET_NAMES = ['Nationalteam', 'Weiß', 'Schwarz', 'Rot', 'Blau', 'Gelb', 'Grün', 'Orange']
/** How the player of this device controls a jump. */
const jumpDevice = () => { const s = game().save.settings; return { intent: jumpOptions(s), lag: s.lag / 1000 } }
/** National kit; the career athlete may wear an own helmet. */
export const kitOf = (a: Athlete, helmet = a.id === 'me' ? game().save.career?.helmet ?? 0 : 0) => { const k = nationByCode(a.nation).kit; return helmet ? { ...k, helmet: HELMETS[helmet]!, helmet2: HELMETS[helmet]!, shell: 0 } : k }

/** Real venues have two scenes, the hill and the ski stadium. Runs `go` at once when the right one is on screen. */
function at(c: Competition, part: Part, go: () => void) {
  if (director.at(c.spec.venue, part)) { go(); return } director.stop()
  void director.venue(c.spec.venue, c.spec.cond, part).then((ok) => { if (ok && game().session?.comp === c) go() })
}
const partOf = (c: Competition): Part => (c.current?.kind === 'race' ? 'race' : 'jump')
export async function startSession(comp: Competition, ctx: SessionCtx) {
  void suitsReady(comp.spec.entries.map((e) => e.nation))
  director.stop(); game().set({ session: { comp, ctx, phase: 'brief', row: null, order: 0 }, screen: 'event', paused: false })
  if (await director.venue(comp.spec.venue, comp.spec.cond, partOf(comp))) if (game().session?.phase === 'brief') director.show?.hillShot()
}
/** Continues with whatever comes next. */
export function proceed() {
  const s = S(), c = s.comp; if (!c) return
  if (c.done) { if (s.phase !== 'podium') at(c, 'race', () => { ceremony(c); upd({ phase: 'podium' }) }); else finishSession(); return }
  at(c, partOf(c), () => (c.current!.kind === 'jump' ? nextJump() : startRace()))
}
export function simulateStage() {
  const c = S().comp!; director.stop(); if (c.current?.kind === 'jump') { c.runJumps(c.jumpsDone()); c.finishJump(); board('board') } else if (c.current) { c.simulateRace(); board('raceboard') }
}
function board(phase: 'board' | 'raceboard') { director.stop(); director.show?.hillShot(); game().set({ screen: 'event', paused: false }); upd({ phase, row: null }) }
/** Distance that takes the lead with average marks and compensation as they stand. */
function toBeat(c: Competition, order: number): number {
  const best = Math.max(0, ...c.jumpStandings().filter((s) => c.jumps.some((j) => j.entry.id === s.entry.id && j.round === c.current!.round)).map((s) => s.points)); if (!best || c.def.team > 1) return 0
  const h = c.hill.spec, e = c.jumpEnv(order), wind = -e.wind.spec.mean * (e.wind.spec.mean > 0 ? h.windHead : h.windTail), gate = -(e.gate - h.baseGate) * h.gateStep * h.gateFactor, me = c.jumpOrder()[order]!.entry, had = c.def.first === 'race' ? c.raceStandings().find((s) => s.entry.id === me.id)?.points ?? 0 : c.jumpPoints(me)
  return Math.round((h.k + (best - had - pointsAtK(h.k) - (c.def.style ? 54 : 0) - wind - gate) / h.meterValue) * 2) / 2
}
const jumper = (a: Athlete) => ({ name: `${a.first} ${a.last}`, nation: a.nation })
function nextJump() {
  const c = S().comp!, o = c.jumpOrder(), i = c.runJumps(c.jumpsDone(), (e) => e.isPlayer); if (i >= o.length) { c.finishJump(); board('board'); return }
  const { entry, athlete } = o[i]!, st = game().save.settings
  const play = new JumpPlay(director.stage!, { hillIndex: c.spec.hillIndex, env: c.jumpEnv(i), params: c.params(athlete, true), look: look(athlete, 'jump', entry.bib, entry.role, c.def.team > 1), who: jumper(athlete), control: 'player', camera: st.camJump, beat: toBeat(c, i), scoring: c.scoring(), ...jumpDevice() })
  director.start(play); game().set({ screen: 'play', paused: false }); upd({ phase: 'jump', order: i, row: null })
  play.onScore = (score, state) => {
    c.record(i, entry, athlete, score); const row = c.jumps.at(-1)!; addStats({ jumps: 1, metres: Math.round(score.distance), falls: score.crashed ? 1 : 0, telemarks: score.telemark ? 1 : 0 }, { longest: score.crashed ? 0 : score.distance, longestHill: c.hill.spec.name, bestTotal: score.total })
    hillRecord(c, score.distance, athlete, state.crashed); upd({ phase: 'card', row })
  }
}
function hillRecord(c: Competition, d: number, a: Athlete, crashed: boolean) {
  const k = `${c.spec.venue.id}:${c.spec.hillIndex}`, r = game().save.hillRecords[k]; if (crashed || (r && r.distance >= d)) return
  game().patch((s) => ({ hillRecords: { ...s.hillRecords, [k]: { distance: d, name: `${a.first} ${a.last}`, nation: a.nation, year: String(s.career?.year ?? s.year) } } })); if (r) game().say(`Schanzenrekord: ${d.toFixed(1).replace('.', ',')} m`)
}
/** After the card: next jumper of the team, or the rest of the field. */
export function afterJump() { const s = S(); if (s.ctx.kind === 'practice') { practice(s.comp!); return } nextJump() }
export function watch(row: JumpRow) {
  const c = S().comp!, env = { ...c.jumpEnv(row.order, row.round), gate: row.gate }, back = S().phase; if (row.entry.isPlayer) return
  if (!director.at(c.spec.venue, 'jump')) { at(c, 'jump', () => watch(row)); return }
  const play = new JumpPlay(director.stage!, { hillIndex: c.spec.hillIndex, env, params: c.params(row.athlete), look: look(row.athlete, 'jump', row.entry.bib, row.entry.role, c.def.team > 1), who: jumper(row.athlete), control: 'ai', camera: game().save.settings.camJump === 'ego' ? 'chase' : game().save.settings.camJump, beat: 0, scoring: c.scoring(), pressure: c.spec.pressure, auto: true })
  director.start(play); game().set({ screen: 'play' }); upd({ phase: 'watch', row, note: back })
}
export function endWatch() { board((S().note as 'board' | 'raceboard') ?? 'board') }

function startRace(playerDrives = true) {
  const c = S().comp!, mine = c.raceField().find((f) => f.entry.isPlayer); if (!mine && playerDrives) { simulateStage(); return }
  const race = c.buildRace(playerDrives), st = game().save.settings, rd = c.current!.race!, field = c.raceField(), bibs = Object.fromEntries(field.map((f, i) => [f.entry.id, rd.start === 'pursuit' || rd.start === 'order' ? i + 1 : f.entry.bib]))
  const play = new RacePlay(director.stage!, { race, playerId: playerDrives ? mine!.entry.id : null, camera: playerDrives ? st.camRace : 'tv', bibs, bibRoles: Object.fromEntries(field.flatMap((f) => (f.entry.role ? [[f.entry.id, f.entry.role]] : []))), team: c.def.team > 1, pursuit: rd.start !== 'interval', laps: rd.legs ? rd.legs[c.spec.length].length : c.lapsOf(rd), intent: raceOptions(st) })
  director.start(play); game().set({ screen: 'play', paused: false }); upd({ phase: 'race' }); play.onStage = (s) => { if (s === 'over') endRace() }
}
export const watchRace = () => at(S().comp!, 'race', () => startRace(false))
export function endRace() {
  const p = director.race, s = S(); if (!p || !p.setup.playerId && !s.comp) return; if (s.ctx.kind === 'trial') { trialDone(); return }
  const c = s.comp!, race = p.finishField(), me = p.me; if (me) addStats({ races: 1, km: Math.round(race.spec.distance / 100) / 10, perfect: p.count.perfect, overtakes: p.count.overtakes }, { topSpeed: p.count.top })
  c.recordRace(race); board('raceboard')
}
function ceremony(c: Competition) {
  director.stop(); const top = c.final.slice(0, 3); director.show?.podium(top.map((s) => look(s.entry.athletes[0]!, 'xc', s.entry.bib, s.entry.role, c.def.team > 1)), top.map((s) => s.entry.nation)); emit('ceremony'); game().set({ screen: 'event' })
}
export const myResult = (c: Competition): Standing | undefined => c.final.find((s) => s.entry.isPlayer)
export function finishSession() {
  const s = game().session; if (!s?.comp) { leave(); return } const c = s.comp, me = myResult(c)
  if (me && c.done) { addStats({ events: 1, wins: me.rank === 1 ? 1 : 0, podiums: me.rank <= 3 ? 1 : 0 }); if (me.rank <= 3 && s.ctx.kind !== 'career') game().patch((q) => ({ trophies: [{ name: `${c.spec.name}, ${c.spec.venue.place}`, date: new Date().toISOString().slice(0, 10), rank: me.rank }, ...q.trophies].slice(0, 60) })) }
  const g = game(); director.stop()
  if (s.ctx.kind === 'career' && g.save.career) { const ev = s.ctx.event; g.patch((q) => ({ career: bookEvent(q.career!, ev, c) })); g.set({ session: null, screen: 'career', tab: '' }) }
  else if (s.ctx.kind === 'series' && g.save[s.ctx.slot]) { const k = s.ctx.slot; g.patch((q) => ({ [k]: bookSeries(q[k]!, c) })); g.set({ session: null, screen: 'series', tab: k }) } else g.set({ session: null, screen: 'home', tab: '' })
}
/** Leaves a running competition without a result. */
export function leave() { const x = game().session, k = x?.ctx.kind; if (k === 'lesson') { director.stop(); game().set({ session: null, paused: false, screen: 'tutorial', tab: '' }); return } if (x?.ctx.kind === 'trial' && x.ctx.live) { director.stop(); game().set({ session: null, paused: false, screen: 'room', tab: '' }); return } const own = k === 'practice' && x!.comp!.spec.entries[0]!.id === 'me'; director.stop(); game().set({ session: null, paused: false, screen: k === 'career' || own ? 'career' : k === 'series' ? 'series' : k === 'trial' || k === 'practice' ? 'training' : 'home', tab: x?.ctx.kind === 'series' ? x.ctx.slot : own ? 'training' : '' }) }

// ---- training and open boards ------------------------------------------------------------------------------------
let round = 0
/** Three practice jumps of the career athlete make the training week more effective. */
function drill() { game().patch((q) => { const c = q.career; if (!c) return {}; const k = `${c.year}-${c.week}`, n = c.drill?.k === k ? c.drill.n + 1 : 1; if (n === 3) game().say('Einheit geschafft: Training diese Woche plus 20 %'); return { career: { ...c, drill: { k, n } } } }) }
/** Free jumping on any hill. Every jump gets new wind. */
export async function practice(c: Competition) {
  const g = game(); if (g.session?.comp !== c) { g.set({ session: { comp: c, ctx: { kind: 'practice' }, phase: 'jump', row: null, order: 0 }, screen: 'play', paused: false }); if (!(await director.venue(c.spec.venue, c.spec.cond, 'jump'))) return }
  const e = c.spec.entries[0]!, a = e.athletes[0]!, i = round++, env = c.jumpEnv(i), play = new JumpPlay(director.stage!, { hillIndex: c.spec.hillIndex, env, params: c.params(a, true), look: look(a, 'jump', e.bib), who: jumper(a), control: 'player', camera: game().save.settings.camJump, beat: 0, scoring: c.scoring(), ...jumpDevice() })
  play.skipIntro(); director.start(play); game().set({ screen: 'play', paused: false }); upd({ phase: 'jump', order: i, row: null })
  play.onScore = (score, st) => { addStats({ jumps: 1, metres: Math.round(score.distance), falls: score.crashed ? 1 : 0, telemarks: score.telemark ? 1 : 0 }, { longest: score.crashed ? 0 : score.distance, longestHill: c.hill.spec.name }); hillRecord(c, score.distance, a, st.crashed); upd({ phase: 'card', row: { entry: e, athlete: a, score, order: i, gate: env.gate, round: 0, points: score.total } }); if (a.id === 'me') drill() }
}
export async function startTrial(b: BoardInfo, rival: { name: string; value: number; tape: string } | null = null) {
  director.stop(); const g = game(), v = venueById(b.venue); g.set({ session: { comp: null, ctx: { kind: 'trial', board: b, rival }, phase: b.kind, row: null, order: 0 }, screen: 'play', paused: false }); if (!(await director.venue(v, trialConditions(b), b.kind))) return
  const st = game().save.settings, me = { ...TRIAL_ATHLETE, nation: game().save.profile.nation || 'AUT' }
  if (b.kind === 'jump') { const t = jumpTrial(b), play = new JumpPlay(director.stage!, { hillIndex: b.index, ...t, look: look(me, 'jump', 1), control: 'player', camera: st.camJump, beat: 0, scoring: { style: true, wind: true }, ...jumpDevice() }); director.start(play); play.onScore = () => trialDone() }
  else { const best = rival ?? bestTape(b), play = new RacePlay(director.stage!, { race: raceTrial(b, st.scheme), playerId: 'me', intent: raceOptions(st), camera: st.camRace, bibs: { me: 1 }, pursuit: true, laps: 1, ghost: best ? { race: raceTrial(b, splitTape(best.tape).scheme), tape: best.tape, look: look(me, 'xc', 'G') } : undefined }); director.start(play); play.onStage = (s) => { if (s === 'over') trialDone() } }
  game().bump()
}
/** Everybody in the room skis the same course on the own device; the others appear as live opponents. */
async function startLive(r: RoomView) {
  const b = parseBoard(r.board); director.stop(); game().set({ session: { comp: null, ctx: { kind: 'trial', board: b, rival: null, live: true }, phase: 'race', row: null, order: 0 }, screen: 'play', paused: false }); if (!(await director.venue(venueById(b.venue), trialConditions(b), b.kind))) return
  const rider = (nation: string, i: number) => look({ ...TRIAL_ATHLETE, nation, look: { ...TRIAL_ATHLETE.look, face: i % 5, hair: i % 3, hairColor: (i * 3) % 7 } }, 'xc', i), play = new RacePlay(director.stage!, { race: raceTrial(b, game().save.settings.scheme), playerId: 'me', intent: raceOptions(game().save.settings), camera: game().save.settings.camRace, bibs: { me: 1 }, pursuit: false, laps: 1, live: liveField(r, (m, i) => rider(m.nation, i)) })
  director.start(play); play.onStage = (s) => { if (s === 'finish') finishRoom(play.recording()).catch((e: Error) => game().say(e.message)); if (s === 'over') { trialDone(); leave() } }; game().bump()
}
setStartHandler((r) => void startLive(r))
const bestTape = (b: BoardInfo) => game().save.scores.filter((s) => s.board === b.id && s.tape).sort((x, y) => (betterThan(b, x.value, y.value) ? -1 : 1))[0] ?? null
function trialDone() {
  const s = S(); if (s.ctx.kind !== 'trial' || s.phase === 'trialcard') return; const b = s.ctx.board, j = director.jump, r = director.race, value = j ? j.score!.total : Math.round(r!.me!.time * 100) / 100, tape = j ? j.tape.toString() : r!.recording(), distance = j?.score!.distance
  const { rank, best } = addScore({ board: b.id, value, name: game().save.profile.name || 'Du', date: new Date().toISOString().slice(0, 10), tape, distance }); upd({ phase: 'trialcard', trial: { value, best, distance, tape, rank, rivalBeaten: s.ctx.rival ? betterThan(b, value, s.ctx.rival.value) : null } })
}
export const againTrial = () => { const s = S(); if (s.ctx.kind === 'trial') void startTrial(s.ctx.board, s.ctx.rival) }
export { TAKEOFF_TIME }
