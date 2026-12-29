import { FORMATS, type FormatDef, type FormatId, type LengthId } from '../../data/rules.ts'
import type { Venue } from '../../data/venues.ts'
import { emit } from '../../game/events.ts'
import type { Gender } from '../../sim/athlete.ts'
import { fmtNum } from '../../sim/trial.ts'
import { artUrl } from '../backdrop/Backdrop.tsx'
import { FORMAT_STORY } from '../gallery/formats.ts'
import { FormatSketch } from './icons.tsx'

const HOW: Record<FormatId, string> = {
  gundersen: '4 s Rückstand je Punkt', gundersen2: 'Zwei Sprünge zählen', compact: 'Feste Startabstände', mass: 'Erst laufen, dann springen', prolog: 'Start alle 15 s, Sprung am Schluss',
  elimination: '30, dann 20, dann 10 Starter', team: 'Vier springen, vier laufen', teamsprint: 'Zwei wechseln sich ab', mixed: 'Zwei Frauen, zwei Männer', jumping: 'Die Punkte entscheiden', skiing: 'Alle starten gemeinsam',
}
const GROUPS: [string, FormatId[]][] = [['Einzel', ['gundersen', 'compact', 'mass', 'gundersen2', 'prolog', 'elimination']], ['Team', ['team', 'teamsprint', 'mixed']], ['Eine Disziplin', ['jumping', 'skiing']]]
export interface Raced { gender: Gender; length: LengthId; venue: Venue }

/** Distance that is really skied here with the chosen length. Counts short main loops more often, like the competition does. */
export function distanceText(format: FormatDef, { gender, length, venue }: Raced): string {
  const race = format.races[gender][0]; if (!race) return `${format.jumps} Durchgänge`
  const legs = race.legs?.[length], loop = venue.courses[race.course]!.length
  if (legs) return legs.every((leg) => leg === legs[0]) ? `${legs.length} × ${fmtNum(legs[0]! / 1000, 2).replace(/,?0+$/, '')} km` : `${fmtNum(legs.reduce((a, b) => a + b, 0) / 1000, 1)} km`
  const laps = race.laps[length] * (race.course === 0 ? Math.max(1, Math.round(2500 / loop)) : 1), km = fmtNum((laps * loop) / 1000, 1).replace(',0', '')
  return format.id === 'elimination' ? `3 × ${km} km` : `${km} km`
}
export function FormatCards({ value, set, raced }: { value: FormatId | null; set: (format: FormatId) => void; raced: Raced }) {
  return <div className="stack">{GROUPS.map(([name, ids]) => <div className="field" key={name}><span className="lab">{name}</span>
    <div className="formats" role="group" aria-label={`Format, ${name}`}>{ids.map((id) => <button type="button" key={id} className={`fcard${id === value ? ' on' : ''}`} aria-pressed={id === value} onClick={() => { emit('click'); set(id) }}>
      <span className="fart"><img src={artUrl(FORMAT_STORY[id].art, 'small')} alt="" loading="lazy" decoding="async" /><FormatSketch format={FORMATS[id]} /></span><b>{FORMAT_STORY[id].name ?? FORMATS[id].name}</b><small>{distanceText(FORMATS[id], raced)}. {HOW[id]}</small>
    </button>)}</div></div>)}</div>
}
