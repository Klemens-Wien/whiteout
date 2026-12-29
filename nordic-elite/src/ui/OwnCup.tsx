import { useState } from 'react'
import { FORMATS, type FormatId } from '../data/rules.ts'
import { VENUES, venueById } from '../data/venues.ts'
import { myAthlete } from '../game/quick.ts'
import { hashSeed } from '../sim/rng.ts'
import { makeSeries } from '../sim/season.ts'
import { game, useGame } from '../state/store.ts'
import { Btn, Page } from './kit.tsx'
import { AthletePick } from './select/common.tsx'
import { placeArt } from './select/PlacePicker.tsx'

interface Item { venue: string; hill: number; format: FormatId }
const FIRST: Item[] = [{ venue: 'kulm', hill: 0, format: 'compact' }, { venue: 'ramsau', hill: 0, format: 'gundersen' }]
const MOST = 12
const options = (real: boolean) => VENUES.filter((v) => !!v.real === real).map((v) => <option key={v.id} value={v.id}>{v.place}, HS {v.hills[0]!.hs}</option>)

/** One competition of an own tournament. `remove` is missing while it is the only one. */
function OwnItem({ item, at, change, remove }: { item: Item; at: number; change: (p: Partial<Item>) => void; remove?: () => void }) {
  return <li className="ownitem"><span className="ownart"><img src={placeArt(item.venue)} alt="" loading="lazy" decoding="async" /><b className="num">{at + 1}</b></span>
    <div className="field"><label htmlFor={`v${at}`}>Ort</label><select id={`v${at}`} value={item.venue} onChange={(e) => change({ venue: e.target.value, hill: 0 })}><optgroup label="Weltcuporte">{options(true)}</optgroup><optgroup label="Erfundene Orte">{options(false)}</optgroup></select></div>
    <div className="field"><label htmlFor={`h${at}`}>Schanze</label><select id={`h${at}`} value={item.hill} onChange={(e) => change({ hill: Number(e.target.value) })}>{venueById(item.venue).hills.map((h, k) => <option key={k} value={k}>{h.name}, {h.tag}</option>)}</select></div>
    <div className="field"><label htmlFor={`f${at}`}>Format</label><select id={`f${at}`} value={item.format} onChange={(e) => change({ format: e.target.value as FormatId })}>{Object.values(FORMATS).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
    {remove && <Btn ghost on={remove}>Entfernen</Btn>}
  </li>
}
export function OwnCup({ tabs }: { tabs: Parameters<typeof Page>[0]['tabs'] }) {
  const [list, setList] = useState<Item[]>(FIRST), [name, setName] = useState('Mein Turnier'), quick = useGame((s) => s.save.quick), length = useGame((s) => s.save.settings.length)
  const change = (at: number, p: Partial<Item>) => setList(list.map((item, k) => (k === at ? { ...item, ...p } : item)))
  const start = () => {
    const events = makeSeries('custom', { seed: hashSeed(Date.now(), 'own'), year: game().save.year, athlete: myAthlete(quick.gender), length, events: list, name: name.trim() || 'Eigenes Turnier' })
    game().patch(() => ({ cup: events })); game().go('series', 'cup')
  }
  return <Page title="Eigenes Turnier" art="own" tabs={tabs} foot={<><Btn off={list.length >= MOST} on={() => setList([...list, { ...list.at(-1)!, venue: VENUES[list.length % VENUES.length]!.id, hill: 0 }])}>Bewerb hinzufügen</Btn><span className="sp" /><Btn pri id="start" on={start}>Turnier starten</Btn></>}>
    <div className="stack"><div className="cols"><div className="field"><label htmlFor="cup-name">Name des Turniers</label><input id="cup-name" type="text" maxLength={32} value={name} onChange={(e) => setName(e.target.value)} /></div><AthletePick g={quick.gender} /></div>
    <ol className="stack" style={{ gap: 8 }}>{list.map((item, at) => <OwnItem key={at} item={item} at={at} change={(p) => change(at, p)} remove={list.length > 1 ? () => setList(list.filter((_, k) => k !== at)) : undefined} />)}</ol></div>
  </Page>
}
