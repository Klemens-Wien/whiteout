import { useEffect } from 'react'
import { FORMATS } from '../data/rules.ts'
import { venueById } from '../data/venues.ts'
import { director } from '../game/director.ts'
import { look } from '../game/flow.ts'
import { suitsReady } from '../render/athlete/suits.ts'
import { jumpRating, overall, xcRating } from '../sim/athlete.ts'
import { TIER_NAME, age, levelOf, levelSpan, myCupRank, nextEvent, weekLabel, type Career } from '../sim/career.ts'
import { fmtNum } from '../sim/trial.ts'
import { useGame } from '../state/store.ts'
import { Facts, Flag, Rows } from './kit.tsx'
import { HillSketch, LoopSketch } from './VenueSketch.tsx'

const SEASON_WEEKS = 26
const TIRED = 45

/** Shows the career athlete beside the overview. */
export function useCareerModel(career: Career | null, visible: boolean) {
  const idle = useGame((s) => s.loading === null)
  useEffect(() => {
    if (!career || !visible) return
    let current = true
    void suitsReady([career.athlete.nation]).then(() => {
      if (!current || !director.show || !director.stage?.venue) return
      director.show.side = 0.42; director.show.turn = 0
      director.show.figure(look(career.athlete, 'xc', career.bib), `career${career.helmet}${career.bib}`)
    })
    return () => { current = false }
  }, [career, visible, idle])
}

const Meter = ({ label, value, warn }: { label: string; value: number; warn: boolean }) =>
  <div className="bar"><span>{label}</span><b>{Math.round(value)}</b><i style={{ '--w': `${value}%`, '--c': warn ? 'var(--hot)' : 'var(--ice)' } as never} /></div>

function NextStart({ career }: { career: Career }) {
  const event = nextEvent(career)
  if (!event) return <section className="stack" style={{ gap: 6 }}><h2>Saisonende</h2><p className="mute">Trainiere bis Woche {SEASON_WEEKS}, dann beginnt die nächste Saison.</p></section>
  const venue = venueById(event.venue), index = Math.min(event.hill, venue.hills.length - 1), wait = event.week - career.week
  return <section className="nextup">
    <div className="stack" style={{ gap: 4 }}>
      <h2>{wait === 0 ? 'Diese Woche' : wait === 1 ? 'Nächste Woche' : `In ${wait} Wochen`}</h2>
      <p className="row"><Flag n={venue.nation} /><b>{event.name}</b></p>
      <p className="mute small">{FORMATS[event.format].name}, {venue.hills[index]!.name} HS{venue.hills[index]!.hs}, {weekLabel(career.year, event.week)}</p>
    </div>
    <span className="vart"><HillSketch venue={venue} index={index} /><LoopSketch venue={venue} /></span>
  </section>
}

export function CareerHome({ career }: { career: Career }) {
  const rank = myCupRank(career), level = levelOf(career.xp), [from, to] = levelSpan(level), skills = career.athlete.skills
  return <div className="stack">
    <Facts list={[['Klasse', TIER_NAME[career.tier]], ['Rang', rank ? `${rank}.` : 'offen'], ['Alter', age(career)], ['Saison', `Woche ${career.week}/${SEASON_WEEKS}`]]} />
    <NextStart career={career} />
    <section className="stack" style={{ gap: 8 }}><h2>Verfassung</h2>
      <Meter label="Form" value={career.form} warn={career.form < 35} /><Meter label="Müdigkeit" value={career.fatigue} warn={career.fatigue > TIRED} />
      {career.fatigue > TIRED && <p className="small lead">Zu müde. Plane Regeneration ein, sonst sinkt die Form.</p>}
    </section>
    <section className="stack" style={{ gap: 8 }}><h2>Können</h2>
      <Facts list={[['Springen', Math.round(jumpRating(skills))], ['Langlauf', Math.round(xcRating(skills))], ['Gesamt', overall(skills)], ['Level', level]]} />
      <div className="goal" style={{ '--w': `${((career.xp - from) / (to - from)) * 100}%` } as never}><span className="mute small">Bis Level {level + 1}</span><span className="small num">{to - career.xp} Punkte</span><i /></div>
    </section>
    <section><h2>Letzte Ergebnisse</h2>{career.results.length
      ? <Rows list={career.results.slice(-5).reverse().map((r, i) => ({ key: `${r.event}${i}`, pl: r.rank, name: r.event, v: `${fmtNum(r.distance)} m`, v2: `Sprung ${r.jumpRank}.`, top: r.rank <= 3, medal: r.rank }))} />
      : <p className="mute">Noch kein Start. Die ersten Wochen gehören dem Training.</p>}</section>
    <section><h2>Meldungen</h2><ul className="plain small">{career.news.slice(0, 5).map((n, i) => <li key={i}><span className="mute">Woche {n.week}: </span>{n.text}</li>)}</ul></section>
  </div>
}
