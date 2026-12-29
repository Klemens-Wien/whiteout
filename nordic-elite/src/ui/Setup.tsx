import { useGame } from '../state/store.ts'
import { COMP_TABS, CompGallery, type CompTab } from './gallery/CompGallery.tsx'
import { OwnCup } from './OwnCup.tsx'
import { NewSeries, type SeriesKind } from './series/NewSeries.tsx'

const TITLES: SeriesKind[] = [
  { id: 'champ', name: 'Weltmeisterschaft', text: 'Fünf Bewerbe an einem Ort: zwei Einzel, Massenstart, Mixed und Team. Es zählen Medaillen.', art: 'champ' },
  { id: 'tour', name: 'Seefeld-Triple', text: 'Drei Tage in Seefeld, ein Gesamtsieg.', art: 'place:seefeld' },
]
/** Championships and own tournaments; single competitions have a gallery of their own. */
export function Comps() {
  const [tab, value] = (useGame((s) => s.tab) || 'series').split(':') as [string, string | undefined], go = useGame((s) => s.go), cup = useGame((s) => s.save.cup), open = cup && cup.index < cup.events.length
  if (COMP_TABS.some(([id]) => id === tab)) return <CompGallery tab={tab as CompTab} value={value ?? ''} />
  const tabs = { v: tab, items: [['series', 'Titelkämpfe'], ['own', 'Eigenes Turnier']] as [string, string][], set: (t: string) => go('comps', t) }
  if (tab === 'own') return <OwnCup tabs={tabs} />
  return <NewSeries title="Titelkämpfe" slot="cup" replace={!!open} kinds={TITLES} tabs={tabs}>
    {open && <button type="button" className="slab" onClick={() => go('series', 'cup')}><span><b>{cup.name} fortsetzen</b><small>Bewerb {cup.index + 1} von {cup.events.length}: {cup.events[cup.index]!.name}</small></span></button>}
  </NewSeries>
}
