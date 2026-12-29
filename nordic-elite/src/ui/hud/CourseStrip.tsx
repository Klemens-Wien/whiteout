import { useMemo, useRef } from 'react'
import { director } from '../../game/director.ts'
import type { RacePlay } from '../../game/RacePlay.ts'
import type { Course } from '../../sim/course.ts'
import { fmtNum } from '../../sim/trial.ts'
import { profilePath, useTick } from '../kit.tsx'
import { write } from './shared.tsx'

const WIDTH = 300, HEIGHT = 30
/** Dots of all skiers on the current lap: lines of no length with round ends stay round in a stretched drawing. */
function markers(play: RacePlay, length: number): string {
  const me = play.hud.me!, base = Math.floor(Math.max(0, me.dist) / length) * length
  const dot = (dist: number, kind: string) => `<path class="${kind}" d="M${((((dist - base) % length) + length) % length / length * WIDTH).toFixed(1)} 25h.01"/>`
  let out = ''
  for (const q of play.race.racers) if (q !== me && !q.finished && q.started && Math.abs(q.dist - me.dist) <= length / 2) out += dot(q.dist, 'other')
  for (const dist of play.others) out += dot(dist, 'live')
  if (Number.isFinite(play.hud.ghost)) out += dot(play.hud.ghost, 'ghost')
  const own = Math.max(0, me.dist); return out + dot(own, 'own rim') + dot(own, 'own')
}
const chequers = Array.from({ length: 8 }, (_, i) => `M${(i % 2) * 5 + (Math.floor(i / 2) % 2) * 5} ${Math.floor(i / 2) * 3}h5v3h-5z`).filter((_, i) => i % 2 === 0).join('')

/** Height profile of the lap with everybody on it and the finish flag at its end. */
export function CourseStrip({ course, part }: { course: Course; part?: { from: number; to: number } }) {
  const path = useMemo(() => profilePath(course, WIDTH, HEIGHT), [course]), dots = useRef<SVGGElement>(null), section = useRef<HTMLSpanElement>(null), grade = useRef<HTMLSpanElement>(null)
  useTick(() => {
    const play = director.race; if (!play?.hud.me || !dots.current) return
    dots.current.innerHTML = markers(play, course.length)
    write(section, play.hud.section); const percent = Math.round(play.hud.grade * 100) || 0; write(grade, `${percent > 0 ? '+' : ''}${fmtNum(percent, 0)} %`)
  })
  return <div className="strip course"><svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true"><path className="area" d={path} />{part && <rect className="part" x={(part.from / course.length) * WIDTH} width={((part.to - part.from) / course.length) * WIDTH} height={HEIGHT} />}<g ref={dots} /></svg>
    <svg className="flag" viewBox="0 0 12 22" aria-hidden="true"><path d="M1 0v22" /><path className="cheq" d={chequers} transform="translate(1.6)" /></svg>
    <p><span ref={section} /><span ref={grade} /></p></div>
}
