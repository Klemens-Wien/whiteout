import { useState } from 'react'
import { VENUES } from '../data/venues.ts'
import { myAthlete } from '../game/quick.ts'
import { hashSeed } from '../sim/rng.ts'
import { makeSeries } from '../sim/season.ts'
import { game, useGame } from '../state/store.ts'
import { Btn, Page, Seg } from './kit.tsx'
import { OwnCup } from './OwnCup.tsx'
import { preset } from './Quick.tsx'
import { AthletePick, ClassPick, LENGTHS, LEVELS } from './select/common.tsx'
import { Feature } from './select/Feature.tsx'
import { FormatCards } from './select/FormatCards.tsx'

const EXTRA: [string, string, Parameters<typeof preset>[0]][] = [
  ['Juniorenrennen', 'Der Nachwuchs auf der Normalschanze.', { format: 'gundersen', cup: 'junior', venue: 'oberwaldau', hill: 0 }],
  ['Nationale Meisterschaft', 'Nur Starter aus dem eigenen Land.', { format: 'gundersen', cup: 'nation' }],
]
/** One competition: choose the format here, place and weather on the next page. */
function Singles() {
  const go = useGame((s) => s.go), length = useGame((s) => s.save.settings.length), gender = useGame((s) => s.save.quick.gender)
  const open = (p: Parameters<typeof preset>[0]) => { preset(p); go('quick') }
  return <div className="stack"><Feature /><FormatCards value={null} set={(format) => open({ format, cup: 'world' })} raced={{ gender, length, venue: VENUES[0]! }} />
    <div className="field"><span className="lab">Eigene Starterfelder</span><div className="pick">{EXTRA.map(([name, text, choice]) => <button type="button" key={name} onClick={() => open(choice)}><span><b>{name}</b><span className="mute small">{text}</span></span></button>)}</div></div></div>
}
export function Comps() {
  const tab = useGame((s) => s.tab) || 'series', go = useGame((s) => s.go), cup = useGame((s) => s.save.cup), open = cup && cup.index < cup.events.length
  return <Page title="Wettbewerbe" tabs={{ v: tab, items: [['series', 'Turniere'], ['single', 'Einzelbewerbe'], ['own', 'Eigenes Turnier']], set: (t) => go('comps', t) }}>
    {tab === 'own' ? <OwnCup /> : tab === 'single' ? <Singles />
      : <div className="stack">{open && <button type="button" className="slab" onClick={() => go('series', 'cup')}><span><b>{cup.name} fortsetzen</b><small>Bewerb {cup.index + 1} von {cup.events.length}: {cup.events[cup.index]!.name}</small></span></button>}
        <NewSeries kinds={[['champ', 'Weltmeisterschaft', 'Fünf Bewerbe an einem Ort: zwei Einzel, Massenstart, Mixed und Team. Es zählen Medaillen.'], ['tour', 'Seefeld-Triple', 'Drei Tage in Seefeld, ein Gesamtsieg.']]} replace={!!open} /></div>}
  </Page>
}
export function NewSeries({ kinds, replace, slot = 'cup' }: { kinds: ['champ' | 'tour' | 'world', string, string][]; replace: boolean; slot?: 'cup' | 'series' }) {
  const [k, setK] = useState(kinds[0]![0]), st = useGame((s) => s.save.settings), setting = useGame((s) => s.setting), quick = useGame((s) => s.save.quick), patch = useGame((s) => s.patch), go = useGame((s) => s.go)
  return <div className="cols"><section className="stack"><div className="pick">{kinds.map(([id, n, t]) => <button type="button" key={id} className={id === k ? 'on' : ''} onClick={() => setK(id)}><span><b>{n}</b><span className="mute small">{t}</span></span></button>)}</div></section>
    <section className="stack"><ClassPick /><AthletePick g={quick.gender} /><Seg label="Gegner" v={st.level} set={(level) => setting({ level })} items={LEVELS} /><Seg label="Renndistanz" v={st.length} set={(length) => setting({ length })} items={LENGTHS} />
      <Btn pri id="start" on={() => { const s = makeSeries(k, { seed: hashSeed(Date.now(), k), year: game().save.year, athlete: myAthlete(quick.gender), length: st.length }); patch(() => ({ [slot]: s })); go('series', slot) }}>{replace ? 'Neu beginnen (ersetzt das laufende)' : 'Beginnen'}</Btn></section></div>
}
