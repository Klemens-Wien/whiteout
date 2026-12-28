import { REAL_VENUES, type Venue } from '../data/venues.ts'
import { jumpOptions, playerControl, raceOptions } from '../input/levels.ts'
import type { Athlete } from '../sim/athlete.ts'
import { buildCourse } from '../sim/course.ts'
import { buildHill } from '../sim/hill.ts'
import { juryGate } from '../sim/jury.ts'
import { makeRace, type Race } from '../sim/race.ts'
import { TRIAL_ATHLETE } from '../sim/trial.ts'
import { airDensity, makeWind, snowFriction, type Conditions } from '../sim/wind.ts'
import { game, mark } from '../state/store.ts'
import { director } from './director.ts'
import { look } from './flow.ts'
import { JumpPlay } from './JumpPlay.ts'
import { lessonById, lessonMark, lessonsFor, type JumpLesson, type LessonStart, type RaceLesson } from './lessons.ts'
import { RacePlay } from './RacePlay.ts'

/** What the lesson panel shows. Read every frame, changed only here. */
export const lessonState = { progress: 0, done: false, text: '' }

const lessonVenue = (): Venue => REAL_VENUES.find((v) => v.id === 'ramsau') ?? REAL_VENUES[0]!
const calmDay = (v: Venue): Conditions => ({ weather: 'sun', tempC: -4, altitude: v.altitude, wind: { mean: 0.1, gust: 0.25, cross: 0.1 }, snow: 'packed', hour: 12 })
const pupil = (): Athlete => ({ ...TRIAL_ATHLETE, nation: game().save.profile.nation || 'AUT' })

export function lessonRace(venue: Venue, start: LessonStart, athlete: Athlete, conditions: Conditions): Race {
  const control = playerControl(game().save.settings), course = buildCourse(venue.courses[0]!), distance = start.dist + course.length * 2
  const race = makeRace({
    course, distance, mu: snowFriction(conditions), rho: airDensity(conditions), wind: 0, seed: 7, gridCols: 1, reserveScale: 0.5, assist: control,
    entries: [{ id: 'me', legs: [{ athlete, dist: distance }], startAt: 0, grid: 0, form: 1, wax: 1, isPlayer: true, scheme: control.scheme }],
  })
  Object.assign(race.racers[0]!, { dist: start.dist, v: start.speed })
  return race
}

function complete(id: RaceLesson['id'], text: string) {
  Object.assign(lessonState, { progress: 1, done: true, text }); mark(lessonMark(id)); game().bump()
}
function runRaceLesson(lesson: RaceLesson, venue: Venue) {
  const settings = game().save.settings, athlete = pupil(), course = buildCourse(venue.courses[0]!), check = lesson.check()
  const play = new RacePlay(director.stage!, { race: lessonRace(venue, lesson.start(course), athlete, calmDay(venue)), playerId: 'me', camera: settings.camRace, bibs: { me: 1 }, pursuit: false, laps: 1, intent: raceOptions(settings) })
  director.start(play); play.skipIntro()
  const stop = director.onFrame((dt) => {
    if (director.play !== play) { stop(); return }
    if (play.hud.stage !== 'run' || play.paused || lessonState.done) return
    lessonState.progress = check(play.race, play.me!, dt)
    if (lessonState.progress >= 1) complete(lesson.id, 'Geschafft.')
  })
}
function runJumpLesson(lesson: JumpLesson, venue: Venue) {
  const settings = game().save.settings, athlete = pupil(), conditions = calmDay(venue), hillIndex = venue.hills.length - 1, hill = buildHill(venue.hills[hillIndex]!)
  const env = { hill, wind: makeWind(conditions.wind, 11), gate: juryGate(hill, conditions, 78), rho: airDensity(conditions), mu: snowFriction(conditions), seed: 11 }
  const play = new JumpPlay(director.stage!, {
    hillIndex, env, params: { skills: athlete.skills, massKg: athlete.massKg, form: 1, assist: settings.balance }, look: look(athlete, 'jump', 1),
    control: 'player', camera: settings.camJump, beat: 0, scoring: { style: true, wind: true }, intent: jumpOptions(settings), lag: settings.lag / 1000,
  })
  play.skipIntro(); director.start(play)
  play.onScore = (_score, state) => {
    const verdict = lesson.verdict(state)
    if (verdict.done) complete(lesson.id, verdict.text)
    else { Object.assign(lessonState, { text: verdict.text }); game().bump() }
  }
}

export async function startLesson(id: string) {
  const lesson = lessonById(id), venue = lessonVenue()
  if (!lesson) return
  Object.assign(lessonState, { progress: 0, done: false, text: '' }); director.stop()
  game().set({ session: { comp: null, ctx: { kind: 'lesson', id: lesson.id }, phase: lesson.scene, row: null, order: 0 }, screen: 'play', paused: false })
  if (!(await director.venue(venue, calmDay(venue), lesson.scene))) return
  if (lesson.scene === 'race') runRaceLesson(lesson, venue); else runJumpLesson(lesson, venue)
  game().bump()
}
/** The next lesson in order, or null after the last one. */
export function lessonAfter(id: string) {
  const list = lessonsFor(game().save.settings.scheme)
  return list[list.findIndex((lesson) => lesson.id === id) + 1] ?? null
}
export function leaveLessons() { director.stop(); game().set({ session: null, paused: false, screen: 'tutorial', tab: '' }) }
