import { MapCredits } from './MapCredits.tsx'
import { useEffect, useState } from 'react'
import { nationByCode } from '../data/nations.ts'
import { VENUES, venueById, type Venue } from '../data/venues.ts'
import { director } from '../game/director.ts'
import { myAthlete } from '../game/quick.ts'
import type { Part } from '../render/world/realgeo.ts'
import { fmtNum } from '../sim/trial.ts'
import { game, useGame } from '../state/store.ts'
import { menuDay } from './Home.tsx'
import { Btn, Facts, Flag, Page, Profile } from './kit.tsx'
import { startPractice } from '../game/training.ts'
import { preset, usualFormat } from './Quick.tsx'
import { PlaceCard, SizeFilters, matches, type SizeFilter } from './select/PlacePicker.tsx'
import { HillProfile } from './select/HillProfile.tsx'
import { LoopSketch, loopOf } from './VenueSketch.tsx'

type VenueTab = 'jump' | 'race' | 'facts'

/** Tab format: "" for the list, "ruka" or "ruka:race" for one place. */
export function Venues() {
  const [id, tab] = useGame((s) => s.tab).split(':')
  return id ? <VenueDetail venue={venueById(id)} tab={(tab as VenueTab | undefined) ?? 'jump'} /> : <VenueList />
}

const loopNote = (venue: Venue) => `Runde ${fmtNum(loopOf(venue).length / 1000, 2).replace(/0$/, '')} km, ${Math.round(loopOf(venue).climb)} Höhenmeter`
function VenueGroup({ title, text, venues }: { title: string; text: string; venues: Venue[] }) {
  if (!venues.length) return null
  return <section className="stack" style={{ gap: 10 }}><h2>{title}</h2><p className="mute small">{text}</p>
    <div className="placegrid">{venues.map((venue) => <PlaceCard key={venue.id} venue={venue} note={loopNote(venue)} on={() => game().go('venues', venue.id)} />)}</div></section>
}
function VenueList() {
  const [filter, setFilter] = useState<SizeFilter>('all'), shown = VENUES.filter((v) => matches(v, filter))
  return <Page title="Orte"><div className="stack"><SizeFilters value={filter} set={setFilter} />
    <VenueGroup title="Weltcuporte" text="Schanzen und Loipen auf dem echten Gelände. Bilder und 3D-Ansicht stammen aus dem Spiel." venues={shown.filter((v) => v.real)} />
    <VenueGroup title="Erfundene Orte" text="Bühne für Juniorencup, Kontinentalcup und Meisterschaften." venues={shown.filter((v) => !v.real)} />
  </div></Page>
}

/** Loads the scene beside the panel and sets the camera to the hill or to a flight along the loop. */
function useVenuePreview(venue: Venue, part: Part) {
  useEffect(() => {
    let current = true
    const show = () => { if (!current || !director.show) return; director.show.side = 0.42; if (part === 'jump') director.show.hillShot(); else director.show.tour() }
    void director.preview(venue, menuDay(venue), part).then((ok) => { if (ok) show() })
    return () => { current = false }
  }, [venue, part])
}
function VenueDetail({ venue, tab }: { venue: Venue; tab: VenueTab }) {
  const go = useGame((s) => s.go), quick = useGame((s) => s.save.quick), part: Part = tab === 'race' ? 'race' : 'jump'
  useVenuePreview(venue, part)
  const compete = () => { preset({ venue: venue.id, hill: 0, ...usualFormat(venue.id) }); go('quick', 'event') }
  return <Page half="l" title={venue.place} back={() => go('venues')} right={<Flag n={venue.nation} />}
    tabs={{ v: tab, items: [['jump', 'Schanze'], ['race', 'Langlauf'], ['facts', 'Daten und Quellen']], set: (next) => go('venues', `${venue.id}:${next}`) }}
    foot={<><span className="sp" /><Btn on={() => startPractice(myAthlete(quick.gender), venue.id, 0)}>Probe springen</Btn><Btn pri id="start" on={compete}>Bewerb hier</Btn></>}>
    {tab === 'jump' && <HillPanel venue={venue} />}
    {tab === 'race' && <LoopPanel venue={venue} />}
    {tab === 'facts' && <FactPanel venue={venue} />}
  </Page>
}

const HillPanel = ({ venue }: { venue: Venue }) => <div className="stack">
  <p>{venue.blurb}</p>
  {venue.hills.map((hill) => <section key={hill.name} className="stack" style={{ gap: 8 }}>
    <h2>{hill.name}</h2>
    <Facts list={[['K-Punkt', `${hill.k} m`], ['Hillsize', `${hill.hs} m`], ['Bauart', hill.tag]]} />
    <HillProfile spec={hill} />
  </section>)}
</div>

function LoopPanel({ venue }: { venue: Venue }) {
  const loop = loopOf(venue), steepest = Math.max(...loop.grade)
  return <div className="stack">
    <h2>{loop.spec.name}</h2>
    <Facts list={[['Runde', `${fmtNum(loop.length / 1000, 1)} km`], ['Anstieg', `${Math.round(loop.climb)} m`], ['Steilste Stelle', `${Math.round(steepest * 100)} %`]]} />
    <Profile c={loop} /><LoopSketch venue={venue} width={320} height={150} />
    <ol className="plain">{loop.spec.sections.map((section) => <li key={section.name}><b>{section.name}</b> <span className="mute small">ab {fmtNum((section.at * loop.length) / 1000, 1)} km</span></li>)}</ol>
    <p className="mute small">Dazu gibt es eine Stadionrunde von 750 m für Sprints und Elimination.</p>
  </div>
}

function FactPanel({ venue }: { venue: Venue }) {
  const real = venue.real
  if (!real) return <div className="stack"><p>{venue.name}, {nationByCode(venue.nation).name}. Dieser Ort ist erfunden.</p></div>
  const known = real.facts.filter((f) => f.ok), adapted = real.facts.filter((f) => !f.ok)
  const list = (facts: typeof known) => <dl className="factlist">{facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
  return <div className="stack">
    <p>{venue.name}, {nationByCode(venue.nation).name}, {venue.altitude} m Seehöhe.</p>
    <h2>Belegt</h2>{list(known)}
    <h2>Näherung</h2>{list(adapted)}<p className="mute small">{real.note}</p>
    <h2>Quellen</h2><ul className="plain small">{real.sources.map(([name, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{name}</a></li>)}</ul>
    <h2>Kartendaten</h2><MapCredits />
  </div>
}
