import { venueById } from '../data/venues.ts'
import { playerControl, raceOptions } from '../input/levels.ts'
import { overall, type Athlete } from '../sim/athlete.ts'
import { reviewJump } from '../sim/coach.ts'
import { WHOLE_LOOP, drillDay, drillJump, drillRace, loopFor, parOf, spanOf, type JumpPlan, type RacePlan, type Rider } from '../sim/drill.ts'
import type { JumperParams } from '../sim/jump.ts'
import { jumpTape, splitTape } from '../sim/replay.ts'
import { addStats, game, roster, type Drill, type Screen, type Session } from '../state/store.ts'
import type { GhostRun, JumpNote } from '../state/save.ts'
import { director } from './director.ts'
import { jumpDevice, keepHillRecord, look } from './flow.ts'
import { JumpPlay } from './JumpPlay.ts'
import { RacePlay } from './RacePlay.ts'

const KEEP = { jumps: 240, runs: 120, ghosts: 16 }
const today = () => new Date().toISOString().slice(0, 10)
const drill = (): Drill | null => game().session?.drill ?? null
const training = () => game().save.training
export const planJump = (p: Partial<JumpPlan>) => game().patch((s) => ({ training: { ...s.training, jump: { ...s.training.jump, ...p } } }))
export const planRace = (p: Partial<RacePlan>) => game().patch((s) => ({ training: { ...s.training, race: { ...s.training.race, ...p } } }))

function open(kind: Drill['kind'], athlete: Athlete, back: [Screen, string]) {
  const session: Session = { comp: null, ctx: { kind: 'practice' }, phase: kind, row: null, order: 0, drill: { kind, athlete, back, round: 0, log: [], jump: null, run: null } }
  director.stop(); game().set({ session, screen: 'play', paused: false })
}
function step(phase: Session['phase'], p: Partial<Drill>) {
  const s = game().session; if (!s?.drill) return
  game().set({ session: { ...s, phase, drill: { ...s.drill, ...p } }, screen: 'play', paused: false }); game().bump()
}

// ---- jumping ----------------------------------------------------------------------------------------------------
export async function startJumpDrill(athlete: Athlete, back: [Screen, string] = ['training', 'jump']) {
  const plan = training().jump, venue = venueById(plan.venue)
  open('jump', athlete, back)
  if (await director.venue(venue, drillDay(venue, plan.weather), 'jump')) if (drill()?.kind === 'jump') nextDrillJump()
}
/** Goes from any page straight to a hill, with calm air and the usual gate. */
export function startPractice(athlete: Athlete, venue: string, hill: number, wind: 'calm' | 'real' = 'calm') {
  const { screen, tab } = game()
  planJump({ venue, hill, focus: 'full', gate: 0, wind: 0, gusts: wind === 'calm' ? 'none' : 'some', weather: 'sun', tempo: 1 })
  void startJumpDrill(athlete, [screen, tab])
}
/** `same` repeats the last jump with the same gusts. */
export function nextDrillJump(same = false) {
  const d = drill(), plan = training().jump; if (!d) return
  const round = same && d.round ? d.round : d.round + 1, a = d.athlete, settings = game().save.settings
  const env = drillJump(plan, a, round), params: JumperParams = { skills: a.skills, massKg: a.massKg, form: 1, assist: playerControl(settings).balance }
  const best = Math.max(0, ...d.log.filter((n) => n.venue === plan.venue && n.hill === plan.hill && !n.crashed).map((n) => n.distance))
  const play = new JumpPlay(director.stage!, { hillIndex: plan.hill, env, params, look: look(a, 'jump', round), who: { name: `${a.first} ${a.last}`, nation: a.nation }, control: 'player', camera: settings.camJump, beat: best, scoring: { style: true, wind: true }, focus: plan.focus, tempo: plan.tempo, ...jumpDevice() })
  play.skipIntro(); director.start(play); step('jump', { round, jump: null }); play.onScore = () => landed(play, plan)
}
function landed(play: JumpPlay, plan: JumpPlan) {
  const d = drill(), score = play.score!, { env, params } = play.setup; if (!d) return
  const review = reviewJump(env, params, jumpTape().load(play.tape.toString())), { lost } = review, a = d.athlete, full = plan.focus === 'full'
  const note: JumpNote = { venue: plan.venue, hill: plan.hill, who: a.id, name: `${a.first} ${a.last}`, focus: plan.focus, gate: env.gate, wind: Math.round(score.windAvg * 10) / 10, distance: score.distance, points: score.total, timing: score.timing, lost: [lost.inrun, lost.takeoff, lost.flight, lost.landing], telemark: score.telemark, crashed: score.crashed, at: today() }
  game().patch((s) => ({ training: { ...s.training, jumps: [...s.training.jumps, note].slice(-KEEP.jumps) } }))
  if (full) {
    addStats({ jumps: 1, metres: Math.round(score.distance), falls: score.crashed ? 1 : 0, telemarks: score.telemark ? 1 : 0 }, { longest: score.crashed ? 0 : score.distance, longestHill: env.hill.spec.name })
    if (!score.crashed && fair(plan)) keepHillRecord(`${plan.venue}:${plan.hill}`, score.distance, a)
    if (a.id === 'me') countUnit()
  }
  step('card', { jump: { score, review }, log: [...d.log, note] })
}
/** Records only count from the usual gate or lower, in ordinary wind and at full speed. */
const fair = (plan: JumpPlan) => plan.gate <= 0 && Math.abs(plan.wind) <= 1 && plan.tempo === 1
/** Three practice jumps of the career athlete make the training week more effective. */
function countUnit() {
  game().patch(({ career }) => {
    if (!career) return {}
    const k = `${career.year}-${career.week}`, n = career.drill?.k === k ? career.drill.n + 1 : 1
    if (n === 3) game().say('Einheit geschafft: Training diese Woche plus 20 %')
    return { career: { ...career, drill: { k, n } } }
  })
}

// ---- skiing -----------------------------------------------------------------------------------------------------
const rider = (athlete: Athlete): Rider => ({ athlete, control: playerControl(game().save.settings) })
/** Runs compare only with the same part, weather, legs and athlete. */
export const runKey = (p: RacePlan, who: string) => [p.venue, p.loop, p.section === WHOLE_LOOP ? 'all' : p.section, p.tired ? 'tired' : 'fresh', p.weather, who].join(':')
export const bestRun = (key: string): GhostRun | null => training().ghosts.find((g) => g.key === key) ?? null
const pacerFor = (a: Athlete) => roster().filter((q) => q.gender === a.gender && q.id !== a.id).sort((x, y) => overall(y.skills) - overall(x.skills))[0]!

export async function startRaceDrill(athlete: Athlete, back: [Screen, string] = ['training', 'race']) {
  const plan = training().race, venue = venueById(plan.venue)
  open('race', athlete, back)
  if (await director.venue(venue, drillDay(venue, plan.weather), 'race')) if (drill()?.kind === 'race') runDrill()
}
export function runDrill() {
  const d = drill(), plan = training().race; if (!d) return
  const course = loopFor(plan), me = rider(d.athlete), par = parOf(plan, course, d.athlete), best = bestRun(runKey(plan, d.athlete.id)), settings = game().save.settings
  const pacer = plan.rival === 'pacer' ? pacerFor(d.athlete) : undefined, race = drillRace({ plan, course, me, pacer, speed: par.speed })
  const ghost = plan.rival === 'ghost' && best ? { tape: best.tape, look: look(d.athlete, 'xc', 'G'), race: drillRace({ plan, course, me: { athlete: { ...d.athlete, skills: best.skills, massKg: best.massKg }, control: { ...best.control, scheme: splitTape(best.tape).scheme } }, speed: par.speed }) } : undefined
  const play = new RacePlay(director.stage!, { race, playerId: 'me', camera: settings.camRace, bibs: { me: 1, pacer: 2 }, pursuit: true, laps: 1, intent: raceOptions(settings), part: spanOf(course, plan.section), ghost })
  play.skipIntro(); director.start(play); step('race', { round: d.round + 1, run: null }); play.onStage = (s) => { if (s === 'over') finished(play, plan, par.time) }
}
function finished(play: RacePlay, plan: RacePlan, par: number) {
  const d = drill(), me = play.me; if (!d || !me) return
  const key = runKey(plan, d.athlete.id), best = bestRun(key), time = Math.round(me.time * 100) / 100, splits = me.splits.map((t) => t - me.spec.startAt), span = spanOf(play.course, plan.section), alone = plan.rival !== 'pacer', a = d.athlete
  if (alone && (!best || time < best.time)) keepGhost({ key, time, splits, tape: play.recording(), skills: a.skills, massKg: a.massKg, control: rider(a).control })
  game().patch((s) => ({ training: { ...s.training, runs: [...s.training.runs, { key, venue: plan.venue, part: span.name, who: a.id, name: `${a.first} ${a.last}`, time, tired: plan.tired, at: today() }].slice(-KEEP.runs) } }))
  addStats({ km: Math.round((span.to - span.from) / 100) / 10, perfect: play.count.perfect }, { topSpeed: play.count.top })
  step('card', { run: { time, splits, best: best && { time: best.time, splits: best.splits }, par, perfect: play.count.perfect, pushes: play.count.pushes, top: play.count.top, mean: ((span.to - Math.max(0, span.from)) / time) * 3.6, left: me.body.reserve / me.body.reserveMax, name: span.name } })
}
const keepGhost = (run: GhostRun) => game().patch((s) => ({ training: { ...s.training, ghosts: [...s.training.ghosts.filter((g) => g.key !== run.key), run].slice(-KEEP.ghosts) } }))
/** Next part of the loop, after the last one the first again. */
export function nextSection() {
  const plan = training().race, count = loopFor(plan).spec.sections.length
  planRace({ section: (plan.section + 1) % count }); runDrill()
}
/** Starts the current jump or run again without waiting for its end. */
export function restartDrill() { const d = drill(); if (d?.kind === 'race') runDrill(); else nextDrillJump(true) }
