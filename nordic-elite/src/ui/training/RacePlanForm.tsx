import { useMemo } from 'react'
import { venueById } from '../../data/venues.ts'
import { emit } from '../../game/events.ts'
import { bestRun, planRace, runKey } from '../../game/training.ts'
import { myAthlete } from '../../game/quick.ts'
import { WHOLE_LOOP, loopFor, spanOf, type RacePlan, type Rival } from '../../sim/drill.ts'
import { fmtNum, fmtTime } from '../../sim/trial.ts'
import { useGame } from '../../state/store.ts'
import { Seg, profilePath } from '../kit.tsx'
import { AthletePick, ClassPick } from '../select/common.tsx'
import { PlacePicker } from '../select/PlacePicker.tsx'
import { WeatherCards } from '../select/WeatherCards.tsx'

const RIVALS: [Rival, string][] = [['ghost', 'Deine beste Fahrt'], ['pacer', 'Weltklasse'], ['none', 'Allein']]
const WIDTH = 600, HEIGHT = 84

/** Height profile of the loop; every part is a button. */
export function SectionPicker({ plan, who }: { plan: RacePlan; who: string }) {
  const course = useMemo(() => loopFor(plan), [plan.venue, plan.loop]), count = course.spec.sections.length, pick = (section: number) => { emit('click'); planRace({ section }) }
  useGame((s) => s.save.training.ghosts)
  const time = (section: number) => { const best = bestRun(runKey({ ...plan, section }, who)); return best ? fmtTime(best.time) : 'offen' }
  const climb = (section: number) => { const { from, to } = spanOf(course, section); let up = 0; for (let s = from + 5; s <= to; s += 5) up += Math.max(0, course.at(course.h, Math.min(s, course.length - 0.1)) - course.at(course.h, s - 5)); return Math.round(up) }
  const row = (section: number) => { const { from, to, name } = spanOf(course, section); return <button type="button" key={section} className={section === plan.section ? 'on' : ''} aria-pressed={section === plan.section} onClick={() => pick(section)}><span><b>{name}</b><small>{to - from < 1000 ? `${Math.round(to - from)} m` : `${fmtNum((to - from) / 1000, 2)} km`}, {climb(section)} m bergauf</small></span><span className="num">{time(section)}</span></button> }
  const { from, to } = spanOf(course, plan.section)
  return <div className="field"><span className="lab">Abschnitt</span>
    <svg className="sprof" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true"><path className="hill" d={profilePath(course, WIDTH, HEIGHT)} />
      <rect className="sel" x={(from / course.length) * WIDTH} width={((to - from) / course.length) * WIDTH} height={HEIGHT} />
      {course.spec.sections.map((s, i) => <rect key={s.name} className="hit" x={s.at * WIDTH} width={((course.spec.sections[i + 1]?.at ?? 1) - s.at) * WIDTH} height={HEIGHT} onClick={() => pick(i)} />)}</svg>
    <div className="sections" role="group" aria-label="Abschnitt">{[WHOLE_LOOP, ...Array.from({ length: count }, (_, i) => i)].map(row)}</div></div>
}
export const RaceSettings = ({ plan }: { plan: RacePlan }) => <><Seg label="Gegner" v={plan.rival} set={(rival) => planRace({ rival })} items={RIVALS} />
  <Seg label="Beine" v={plan.tired ? 'tired' : 'fresh'} set={(legs) => planRace({ tired: legs === 'tired' })} items={[['fresh', 'Frisch'], ['tired', 'Müde wie im Finale']]} /></>

export function RacePlanForm() {
  const plan = useGame((s) => s.save.training.race), gender = useGame((s) => s.save.quick.gender), venue = venueById(plan.venue); useGame((s) => s.save.quick)
  return <div className="stack"><PlacePicker value={plan.venue} pick={(v) => planRace({ venue: v.id, section: WHOLE_LOOP })} />
    <div className="cols"><section className="stack"><Seg label="Strecke" v={plan.loop} set={(loop) => planRace({ loop, section: WHOLE_LOOP })} items={[[0, venue.courses[0]!.name], [1, venue.courses[1]!.name]]} /><SectionPicker plan={plan} who={myAthlete(gender).id} /></section>
      <section className="stack"><RaceSettings plan={plan} /><ClassPick /><AthletePick g={gender} /></section></div>
    <WeatherCards value={plan.weather} random={false} set={(weather) => { if (weather !== 'auto') planRace({ weather }) }} /></div>
}
