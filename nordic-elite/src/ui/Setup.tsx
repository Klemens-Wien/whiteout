import { useState } from 'react'
import { myAthlete } from '../game/quick.ts'
import { hashSeed } from '../sim/rng.ts'
import { makeSeries } from '../sim/season.ts'
import { game, useGame } from '../state/store.ts'
import { COMP_TABS, CompGallery, type CompTab } from './gallery/CompGallery.tsx'
import { Btn, Page, Seg } from './kit.tsx'
import { OwnCup } from './OwnCup.tsx'
import { AthletePick, ClassPick, LENGTHS, LEVELS } from './select/common.tsx'

/** Championships and own tournaments; single competitions have a gallery of their own. */
export function Comps() {
  const [tab, value] = (useGame((s) => s.tab) || 'series').split(':') as [string, string | undefined], go = useGame((s) => s.go), cup = useGame((s) => s.save.cup), open = cup && cup.index < cup.events.length
  if (COMP_TABS.some(([id]) => id === tab)) return <CompGallery tab={tab as CompTab} value={value ?? ''} />
  return <Page title={tab === 'own' ? 'Eigenes Turnier' : 'Titelkämpfe'} art={tab === 'own' ? 'own' : 'champ'} tabs={{ v: tab, items: [['series', 'Titelkämpfe'], ['own', 'Eigenes Turnier']], set: (t) => go('comps', t) }}>
    {tab === 'own' ? <OwnCup />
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
