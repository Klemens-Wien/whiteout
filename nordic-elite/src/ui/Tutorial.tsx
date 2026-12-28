import { useMemo, useRef } from 'react'
import { lessonById, lessonMark, lessonsFor, type LessonId } from '../game/lessons.ts'
import { leaveLessons, lessonAfter, lessonState, startLesson } from '../game/lessonFlow.ts'
import { keyName, type Action } from '../input/actions.ts'
import { config } from '../input/input.ts'
import { LEVEL_NAME, levelOf } from '../input/levels.ts'
import type { Settings } from '../state/save.ts'
import { game, useGame } from '../state/store.ts'
import { Btn, Page, useTick } from './kit.tsx'
import { coarse } from './Touch.tsx'

/** How to do it, for the device and the settings the player really uses. */
function howTo(id: LessonId, s: Settings, isTouch: boolean): string {
  const poles = s.scheme === 'poles', key = (action: Action) => keyName(config.keys[action][0] ?? ''), name = (label: string, action: Action) => (isTouch ? label : key(action))
  const push = key('push'), left = key('left'), right = key('right')
  const steer = isTouch ? `${s.lefty ? 'Rechter' : 'Linker'} Daumen: aufsetzen und zur Seite ziehen.` : `${left} und ${right}, oder der linke Stick.`
  const where = isTouch ? `Auf der ${s.lefty ? 'linken' : 'rechten'} Seite tippen` : `${push} drücken`
  const strike = s.scheme === 'load' ? `${isTouch ? 'Drücken' : push} halten, bis der Ski geladen ist, dann loslassen.` : `${where}.`
  const release = s.takeoff === 'release'
  const text: Record<LessonId, string> = {
    steer,
    push: poles ? `${name('Stockeinsatz tippen', 'push')}, sobald sich der Ring schließt. Die Beine laufen von selbst.` : `${strike} Jeder Druck ist ein Abstoß.`,
    rhythm: s.scheme === 'beat' || poles ? 'Tippe, wenn sich der Ring schließt.' : 'Halte immer den gleichen Abstand zwischen zwei Abstößen. Der Ring zeigt, wann der nächste fällig ist.',
    sprint: poles ? `${name('Sprint antippen', 'sprint')}: Er rastet ein. Der Ring schließt sich jetzt schneller, bleib im Takt.` : s.scheme === 'beat' ? 'Stell das Tempo auf Sprint und bleib im Takt.' : 'Stoß schneller hintereinander ab, bis die Anzeige im roten Bereich steht. Zu hastig bringt nichts.',
    hills: poles ? `Am Berg schließt sich der Ring schneller. Bergab ${name('Beschleunigen antippen', 'faster')}: Daraus wird die Hocke.` : `Am Berg kürzer und schneller abstoßen. Bergab ${isTouch ? 'die Abstoßseite' : push} gedrückt halten.`,
    curve: `${name('Die Taste Kurve', 'curve')} halten, solange sie gelb leuchtet, und dabei in die Kurve lenken.`,
    takeoff: release ? `${isTouch ? 'Drücken' : push} und halten, solange du in der Hocke fährst. Loslassen, wenn sich der Ring schließt.` : `${where}, wenn sich der Ring schließt.`,
    flight: `Leuchtet ein Bogen, lenke mit ${isTouch ? 'dem Lenkdaumen' : 'Pfeiltasten oder Stick'} dorthin. Kleine Bewegungen genügen.`,
    landing: `${where}, wenn sich der Ring vor der Landung schließt.${s.holdLanding ? ' Danach gedrückt halten.' : ''} Dann das Gleichgewicht halten.`,
  }
  return text[id]
}

export function Tutorial() {
  const seen = useGame((q) => q.save.seen), settings = useGame((q) => q.save.settings), level = levelOf(settings), lessons = lessonsFor(settings.scheme), next = lessons.find((lesson) => !seen.includes(lessonMark(lesson.id)))
  return <Page title="Steuerung üben" foot={<><span className="grow mute small">Stufe: {level ? LEVEL_NAME[level] : 'Eigene'}</span><Btn on={() => game().go('settings', 'ctl')}>Steuerung ändern</Btn><Btn pri id="lesson" on={() => void startLesson((next ?? lessons[0]!).id)}>{next && next !== lessons[0] ? 'Weiter üben' : 'Von vorn beginnen'}</Btn></>}>
    <ol className="pick">{lessons.map((lesson, i) => <li key={lesson.id} style={{ display: 'contents' }}><button type="button" onClick={() => void startLesson(lesson.id)}>
      <span><b>{i + 1}. {lesson.title}</b><span className="mute small">{lesson.goal}</span></span>{seen.includes(lessonMark(lesson.id)) && <span className="go">Geschafft</span>}
    </button></li>)}</ol>
  </Page>
}

/** Instruction and progress during a lesson. */
export function LessonPanel({ id }: { id: string }) {
  const settings = useGame((q) => q.save.settings), bar = useRef<HTMLElement>(null), isTouch = useMemo(coarse, []), lesson = lessonById(id), following = lessonAfter(id)
  useGame((q) => q.v)
  useTick(() => { if (bar.current) bar.current.style.width = `${lessonState.progress * 100}%` })
  if (!lesson) return null
  const finished = lessonState.done || (lesson.scene === 'jump' && lessonState.text !== '')
  return <section className="lesson" aria-live="polite">
    <h2>{lesson.title}</h2>
    <p>{lessonState.text || lesson.goal}</p>
    {!finished && <p className="mute small">{howTo(lesson.id, settings, isTouch)}</p>}
    {lesson.scene === 'race' && <i className="meter"><b ref={bar} /></i>}
    {finished && <div className="row wraprow">
      {lessonState.done && following && <Btn pri id="next" on={() => void startLesson(following.id)}>Nächste Übung</Btn>}
      <Btn pri={!lessonState.done} on={() => void startLesson(id)}>Noch einmal</Btn>
      <Btn ghost on={leaveLessons}>{lessonState.done && !following ? 'Fertig' : 'Übersicht'}</Btn>
    </div>}
  </section>
}
