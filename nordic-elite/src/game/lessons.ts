import type { Course } from '../sim/course.ts'
import type { JumpState } from '../sim/jump.ts'
import { gradeAt, type Race, type Racer } from '../sim/race.ts'
import { naturalLength, paceOf } from '../sim/stroke.ts'

/** Eight lessons, one new action each. Rules: docs/CONTROLS.md. */
export type LessonId = 'steer' | 'push' | 'rhythm' | 'sprint' | 'hills' | 'takeoff' | 'flight' | 'landing'
export interface LessonStart { dist: number; speed: number }
/** Called every frame, returns the progress 0..1. */
export type RaceCheck = (race: Race, me: Racer, dt: number) => number
export interface JumpVerdict { done: boolean; text: string }

interface LessonBase { id: LessonId; title: string; goal: string }
export interface RaceLesson extends LessonBase { scene: 'race'; start: (course: Course) => LessonStart; check: () => RaceCheck }
export interface JumpLesson extends LessonBase { scene: 'jump'; verdict: (state: JumpState) => JumpVerdict }
export type Lesson = RaceLesson | JumpLesson

const STEP = 4
/** First place on the loop where the gradient stays within the limits for the given length. */
export function findStretch(course: Course, length: number, fits: (grade: number, bend: number) => boolean, from = 30): number | null {
  let run = 0
  for (let s = from; s < course.length + from; s += STEP) {
    run = fits(course.at(course.grade, s), Math.abs(course.at(course.curv, s))) ? run + STEP : 0
    if (run >= length) return s - run + STEP
  }
  return null
}
const flat = (course: Course): number => findStretch(course, 160, (grade) => Math.abs(grade) < 0.022) ?? findStretch(course, 90, (grade) => Math.abs(grade) < 0.035) ?? 30

/** A climb that leads into a descent, so that both can be practised in one run. */
function summit(course: Course): number {
  for (let s = 60; s < course.length; s += STEP) {
    const climbs = course.at(course.grade, s) > 0.045 && course.at(course.grade, s + 50) > 0.03
    const descent = findStretch(course, 60, (grade) => grade < -0.035, s + 60)
    if (climbs && descent !== null && descent - s < 260) return s
  }
  return findStretch(course, 60, (grade) => grade > 0.03) ?? 30
}

const steerCheck = (): RaceCheck => {
  let side = 0, changes = 0
  return (race, me) => {
    const edge = race.spec.course.spec.width / 2 - 1.5, now = me.d > edge ? 1 : me.d < -edge ? -1 : 0
    if (now !== 0 && now !== side) { side = now; changes++ }
    return Math.min(1, changes / 5)
  }
}
const pushCheck = (): RaceCheck => (_race, me) => Math.min(1, me.v / (16 / 3.6))
const rhythmCheck = (): RaceCheck => {
  let last = -9, streak = 0
  return (_race, me) => {
    if (me.tapAt !== last) { last = me.tapAt; streak = me.lastTap === 'perfect' || me.lastTap === 'good' ? streak + 1 : 0 }
    return Math.min(1, Math.max(0, streak - 1) / 8)
  }
}
const sprintCheck = (): RaceCheck => {
  let seconds = 0
  return (race, me, dt) => {
    const effort = me.stroke ? paceOf(me.stroke, naturalLength(gradeAt(race, me.dist))) : me.input.pace
    const waiting = me.stroke !== null && me.stroke.since > me.stroke.length * 1.6
    if (effort > 0.88 && !waiting) seconds += dt
    return Math.min(1, seconds / 5)
  }
}
const hillsCheck = (): RaceCheck => {
  let climbed = 0, tucked = 0, before: number | null = null
  return (race, me, dt) => {
    const grade = gradeAt(race, me.dist)
    if (before !== null && grade > 0.02 && me.power > me.body.cp * 0.6) climbed += me.dist - before
    before = me.dist
    if (me.tech === 'tuck') tucked += dt
    return Math.min(1, climbed / 45) * 0.5 + Math.min(1, tucked / 3) * 0.5
  }
}

const seconds = (value: number) => `${Math.abs(value).toFixed(2).replace('.', ',')} Sekunden`
function takeoffVerdict(s: JumpState): JumpVerdict {
  if (Math.abs(s.pressErr) <= 0.06) return { done: true, text: 'Genau an der Kante gestreckt.' }
  return { done: false, text: `${seconds(s.pressErr)} zu ${s.pressErr > 0 ? 'früh' : 'spät'}. Achte auf das grüne Ende des Balkens.` }
}
function flightVerdict(s: JumpState): JumpVerdict {
  const deviation = Math.sqrt(s.devFlight / Math.max(1, s.devN))
  if (s.crashWhere !== 'air' && deviation < 0.42) return { done: true, text: 'Ruhiger Flug, der Punkt blieb nahe der Mitte.' }
  return { done: false, text: 'Der Punkt war zu weit außen. Lenke früh und nur wenig dagegen.' }
}
function landingVerdict(s: JumpState): JumpVerdict {
  if (s.crashed) return { done: false, text: 'Gestürzt. Setz die Landung an, bevor der Balken voll ist, und halte danach das Gleichgewicht.' }
  if (s.mode === 'telemark' && s.telemark >= 0.7) return { done: true, text: 'Telemark gesetzt und gestanden.' }
  return { done: false, text: 'Noch kein Telemark. Drücke, sobald der Balken das grüne Ende erreicht.' }
}

export const LESSONS: Lesson[] = [
  { id: 'steer', title: 'Lenken', goal: 'Wechsle fünfmal zwischen dem linken und dem rechten Rand der Loipe.', scene: 'race', start: (c) => ({ dist: flat(c), speed: 6 }), check: steerCheck },
  { id: 'push', title: 'Abstoßen', goal: 'Komm aus dem Stand auf 16 km/h.', scene: 'race', start: (c) => ({ dist: flat(c), speed: 0 }), check: pushCheck },
  { id: 'rhythm', title: 'Rhythmus finden', goal: 'Lauf neun gleichmäßige Abstöße hintereinander.', scene: 'race', start: (c) => ({ dist: flat(c), speed: 4 }), check: rhythmCheck },
  { id: 'sprint', title: 'Sprinten', goal: 'Halte fünf Sekunden lang den Sprint. Die Reserve sinkt dabei schnell.', scene: 'race', start: (c) => ({ dist: flat(c), speed: 5 }), check: sprintCheck },
  { id: 'hills', title: 'Bergauf und bergab', goal: 'Lauf den Anstieg hoch und geh danach drei Sekunden in die Hocke.', scene: 'race', start: (c) => ({ dist: summit(c), speed: 3.5 }), check: hillsCheck },
  { id: 'takeoff', title: 'Absprung', goal: 'Streck dich genau an der Kante, höchstens 0,06 Sekunden daneben.', scene: 'jump', verdict: takeoffVerdict },
  { id: 'flight', title: 'Flug', goal: 'Halte den Punkt in der Luft nahe der Mitte.', scene: 'jump', verdict: flightVerdict },
  { id: 'landing', title: 'Landung', goal: 'Setz einen Telemark und steh ihn.', scene: 'jump', verdict: landingVerdict },
]
export const lessonById = (id: string): Lesson | undefined => LESSONS.find((lesson) => lesson.id === id)
export const lessonMark = (id: LessonId) => `lesson:${id}`
