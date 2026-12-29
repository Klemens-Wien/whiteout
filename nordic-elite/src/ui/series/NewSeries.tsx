import { useMemo, useState, type ReactNode } from 'react'
import { myAthlete } from '../../game/quick.ts'
import { venueById } from '../../data/venues.ts'
import { hashSeed } from '../../sim/rng.ts'
import { makeSeries } from '../../sim/season.ts'
import { game, useGame } from '../../state/store.ts'
import { artUrl, type Art } from '../backdrop/Backdrop.tsx'
import { Btn, Page, Seg, tap } from '../kit.tsx'
import { AthletePick, ClassPick, LENGTHS, LEVELS } from '../select/common.tsx'
import { Stations } from './Stations.tsx'

export interface SeriesKind { id: 'champ' | 'tour' | 'world'; name: string; text: string; art: Art }
interface Props { title: string; kinds: SeriesKind[]; slot: 'cup' | 'series'; replace: boolean; tabs?: Parameters<typeof Page>[0]['tabs']; children?: ReactNode }

function Kinds({ kinds, value, pick }: { kinds: SeriesKind[]; value: string; pick: (id: SeriesKind['id']) => void }) {
  return <div className="kinds" role="group" aria-label="Titelkampf">{kinds.map((kind) => <button type="button" key={kind.id} className={kind.id === value ? 'on' : ''} aria-pressed={kind.id === value} onClick={tap(() => pick(kind.id))}><img src={artUrl(kind.art, 'small')} alt="" /><b>{kind.name}</b></button>)}</div>
}
/** Presents a season or a championship with its places before it begins. */
export function NewSeries({ title, kinds, slot, replace, tabs, children }: Props) {
  const [seed] = useState(() => hashSeed(Date.now(), 'series')), [chosen, choose] = useState(kinds[0]!.id), kind = kinds.find((k) => k.id === chosen)!
  const settings = useGame((s) => s.save.settings), setting = useGame((s) => s.setting), quick = useGame((s) => s.save.quick), athlete = myAthlete(quick.gender)
  const planned = useMemo(() => makeSeries(chosen, { seed, year: game().save.year, athlete, length: settings.length }), [chosen, seed, athlete, settings.length])
  const start = () => { game().patch(() => ({ [slot]: planned })); game().go('series', slot) }
  return <Page title={title} art={kind.art} tabs={tabs} foot={<><span className="grow sumline"><b>{athlete.first} {athlete.last}</b><small>{planned.events.length} Bewerbe</small></span><Btn pri id="start" on={start}>{replace ? 'Neu beginnen (ersetzt das laufende)' : 'Beginnen'}</Btn></>}>
    <div className="plan">{children}
      {kinds.length > 1 && <Kinds kinds={kinds} value={chosen} pick={choose} />}
      <header key={chosen}><h2>{kind.name}</h2><p>{kind.text}{kind.id === 'champ' && ` Austragungsort: ${venueById(planned.events[0]!.venue).place}.`}</p></header>
      <Stations events={planned.events} />
      <div className="cols"><section className="stack"><AthletePick g={quick.gender} /><ClassPick /></section>
        <section className="stack"><Seg label="Gegner" v={settings.level} set={(level) => setting({ level })} items={LEVELS} /><Seg label="Renndistanz" v={settings.length} set={(length) => setting({ length })} items={LENGTHS} /></section></div>
    </div>
  </Page>
}
