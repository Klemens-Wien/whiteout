import { MapCredits } from './MapCredits.tsx'
import { useEffect, useState } from 'react'
import { nationByCode } from '../data/nations.ts'
import { venueById, type Venue } from '../data/venues.ts'
import { director } from '../game/director.ts'
import { myAthlete } from '../game/quick.ts'
import type { Part } from '../render/world/realgeo.ts'
import { fmtNum } from '../sim/trial.ts'
import { game, useGame } from '../state/store.ts'
import { useBackdrop } from './backdrop/Backdrop.tsx'
import { goUp } from './backTo.ts'
import { PlaceGallery, isFlyingHill } from './gallery/PlaceGallery.tsx'
import { menuDay } from './home/scene.ts'
import { Btn, Facts, Flag, Page, Profile } from './kit.tsx'
import { startPractice } from '../game/training.ts'
import { preset, usualFormat } from './Quick.tsx'
import { Feature } from './select/Feature.tsx'
import { HillProfile } from './select/HillProfile.tsx'
import { LoopSketch, loopOf } from './VenueSketch.tsx'

type VenueTab = 'jump' | 'race' | 'facts'

/** Tab format: "" or "pick:ruka" for the gallery, "ruka" or "ruka:race" for one place. */
export function Venues() {
  const [id, tab] = useGame((s) => s.tab).split(':')
  if (id === 'pick') return <VenueList chosen={tab} />
  return id ? <VenueDetail venue={venueById(id)} tab={(tab as VenueTab | undefined) ?? 'jump'} /> : <VenueList />
}

const compete = (venue: Venue) => { preset({ venue: venue.id, hill: 0, ...usualFormat(venue.id) }); game().go('quick', 'event') }
const tryHill = (venue: Venue) => void startPractice(myAthlete(game().save.quick.gender), venue.id, 0)
function VenueList({ chosen = 'kulm' }: { chosen?: string }) {
  const go = useGame((s) => s.go)
  return <PlaceGallery title="Austragungsorte" value={chosen} pick={(venue) => go('venues', `pick:${venue.id}`)} back={goUp}
    actions={(venue) => [{ label: 'In 3D ansehen', on: () => go('venues', venue.id) }, { label: 'Wettbewerb hier', on: () => compete(venue) }, { label: 'Probe springen', on: () => tryHill(venue) }]} />
}

/** Loads the scene beside the panel and sets the camera to the hill or to a flight along the loop. */
function useVenuePreview(venue: Venue, part: Part) {
  const [live, setLive] = useState(false)
  useBackdrop(live ? null : `place:${venue.id}`, 'open')
  useEffect(() => {
    let current = true
    const show = () => { if (!current || !director.show) return; director.show.side = 0.42; if (part === 'jump') director.show.hillShot(); else director.show.tour(); director.prime(); setLive(true) }
    void director.preview(venue, menuDay(venue), part).then((ok) => { if (ok) show() })
    return () => { current = false }
  }, [venue, part])
}
function VenueDetail({ venue, tab }: { venue: Venue; tab: VenueTab }) {
  const go = useGame((s) => s.go), part: Part = tab === 'race' ? 'race' : 'jump'
  useVenuePreview(venue, part)
  return <Page half="l" title={venue.place} back={() => go('venues', `pick:${venue.id}`)} right={<Flag n={venue.nation} />}
    tabs={{ v: tab, items: [['jump', 'Schanze'], ['race', 'Langlauf'], ['facts', 'Daten und Quellen']], set: (next) => go('venues', `${venue.id}:${next}`) }}
    foot={<><span className="sp" /><Btn on={() => tryHill(venue)}>Probe springen</Btn><Btn pri id="start" on={() => compete(venue)}>Wettbewerb hier</Btn></>}>
    {tab === 'jump' && <HillPanel venue={venue} />}
    {tab === 'race' && <LoopPanel venue={venue} />}
    {tab === 'facts' && <FactPanel venue={venue} />}
  </Page>
}

const HillPanel = ({ venue }: { venue: Venue }) => <div className="stack">
  <p>{venue.blurb}</p>
  {isFlyingHill(venue) && <Feature />}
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
