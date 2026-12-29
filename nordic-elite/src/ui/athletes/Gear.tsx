import { NATIONS, nationByCode } from '../../data/nations.ts'
import { BIB } from '../../game/bibs.ts'
import { emit } from '../../game/events.ts'
import { kitOf, look } from '../../game/flow.ts'
import type { GearPart } from '../../game/gearShots.ts'
import { skiStyle } from '../../render/athlete/AthleteModel.ts'
import { partnerOf } from '../../render/athlete/prints.ts'
import type { Athlete } from '../../sim/athlete.ts'
import { Seg } from '../kit.tsx'
import type { OutfitView } from './stage.ts'

const capital = (name: string) => name[0] + name.slice(1).toLowerCase()
interface Piece { part: GearPart; name: string; text: string }
/** What the model really wears. Makers are the invented ones printed on it. */
export function piecesOf(athlete: Athlete, view: OutfitView): Piece[] {
  const team = nationByCode(view.nation).name, partner = capital(partnerOf(view.nation)), ski = capital(skiStyle(look(athlete, 'jump', 1))[2]), jump = view.outfit === 'jump'
  if (view.outfit === 'podium') return [{ part: 'face', name: 'Gesicht', text: 'Ohne Helm und Brille' }, { part: 'suit', name: 'Teamjacke', text: team }]
  return [
    ...(jump ? [{ part: 'helmet', name: 'Helm', text: `Vollschale mit Kinnriemen, ${partner}` }, { part: 'goggles', name: 'Brille', text: `Verspiegelte Scheibe, Band von ${partner}` }] : [{ part: 'goggles', name: 'Stirnband und Brille', text: 'Sportbrille mit getönter Scheibe' }]) as Piece[],
    { part: 'suit', name: jump ? 'Sprunganzug' : 'Rennanzug', text: `Entwurf für ${team}` },
    { part: 'gloves', name: 'Handschuhe', text: jump ? 'Fünf Finger, eng anliegend' : 'Fünf Finger, mit Stockschlaufe' },
    ...(jump ? [] : [{ part: 'poles', name: 'Stöcke', text: 'Karbonrohr mit Skatingteller' } as Piece]),
    { part: 'boots', name: jump ? 'Sprungschuhe' : 'Skatingschuhe', text: jump ? 'Hoher Schaft mit Vorlage' : 'Fester Schaft bis über den Knöchel' },
    { part: 'skis', name: jump ? 'Sprungski' : 'Skatingski', text: jump ? `${ski} Flug 246` : `${ski} Skate 190` },
  ]
}
interface Props { athlete: Athlete; view: OutfitView; change: (part: Partial<OutfitView>) => void; part: GearPart | null; show: (part: GearPart | null) => void }
/** Every piece brings the camera close; a second press goes back to the whole athlete. */
export function GearPanel({ athlete, view, change, part, show }: Props) {
  const setBib = (text: string) => change({ bib: Math.max(1, Math.min(99, Number(text.replace(/\D/g, '')) || 1)) }), kit = kitOf({ ...athlete, nation: view.nation })
  return <div className="stack">
    <Seg label="Disziplin" v={view.outfit} set={(outfit) => { show(null); change({ outfit }) }} items={[['jump', 'Springen'], ['xc', 'Langlauf'], ['podium', 'Siegerehrung']]} />
    <div className="gear" role="group" aria-label="Ausrüstung ansehen">{piecesOf(athlete, view).map((piece) => <button type="button" key={piece.part} className={piece.part === part ? 'on' : ''} aria-pressed={piece.part === part} onClick={() => { emit('click'); show(piece.part === part ? null : piece.part) }}><b>{piece.name}</b><small>{piece.text}</small></button>)}</div>
    <Seg label="Startnummerntrikot" v={view.role} set={(role) => change({ role })} items={[['none', 'Normal'], ['leader', BIB.leader.label], ['jumper', BIB.jumper.label], ['skier', BIB.skier.label], ['team', 'Team']]} />
    <div className="cols two"><div className="field"><label htmlFor="view-bib">Startnummer (1 bis 99)</label><input id="view-bib" type="text" inputMode="numeric" value={view.bib} onChange={(e) => setBib(e.target.value)} /></div>
      <div className="field"><label htmlFor="view-nation">Nationalteam</label><select id="view-nation" value={view.nation} onChange={(e) => change({ nation: e.target.value })}>{NATIONS.map((n) => <option key={n.code} value={n.code}>{n.name}</option>)}</select></div></div>
    <p className="teamcolors" aria-hidden="true">{[kit.primary, kit.secondary, kit.accent, kit.helmet].map((color, i) => <i key={i} style={{ background: color }} />)}</p>
    <p className="mute small">Anzüge, Helme und Marken sind eigene Entwürfe, keine Kopien der echten Teamkleidung.</p>
  </div>
}
