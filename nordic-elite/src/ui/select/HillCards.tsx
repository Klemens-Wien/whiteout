import type { Venue } from '../../data/venues.ts'
import { emit } from '../../game/events.ts'
import { fmtNum } from '../../sim/trial.ts'
import { useGame } from '../../state/store.ts'
import { HillProfile } from './HillProfile.tsx'

/** The hills of a place side by side, drawn to one scale, with the longest jump of this game. */
export function HillCards({ venue, value, set }: { venue: Venue; value: number; set: (hill: number) => void }) {
  const records = useGame((s) => s.save.hillRecords)
  return <div className="hills" role="group" aria-label="Schanze">{venue.hills.map((hill, i) => {
    const record = records[`${venue.id}:${i}`]
    return <button type="button" key={hill.name} className={`hillcard${i === value ? ' on' : ''}`} aria-pressed={i === value} onClick={() => { emit('click'); set(i) }}>
      <HillProfile spec={hill} />
      <span className="hname"><b>{hill.name}</b><small>{hill.tag}</small></span>
      <span className="hfig"><span className="kp">K {hill.k}</span><span className="hsp">HS {hill.hs}</span>{record && <span className="mute">Rekord im Spiel {fmtNum(record.distance)} m</span>}</span>
    </button>
  })}</div>
}
