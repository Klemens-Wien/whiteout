import { useState } from 'react'
import { director } from '../../game/director.ts'
import type { RacePlay } from '../../game/RacePlay.ts'
import { fmtGap } from '../../sim/trial.ts'
import { Flag, useTick } from '../kit.tsx'

interface Line { rank: number; nation: string; name: string; gap: string; own: boolean }
interface Table { rank: number; field: number; lap: string; lines: Line[] }
const EMPTY: Table = { rank: 1, field: 1, lap: '', lines: [] }

/** The skier ahead, the own row and the one behind, with the live gaps. */
function tableOf(play: RacePlay): Table {
  const h = play.hud, me = h.me!, gap = (seconds: number, sign: string) => (Number.isFinite(seconds) ? `${sign}${fmtGap(seconds).replace(/^\+/, '')}` : '')
  const lines: Line[] = []
  if (h.nameA) lines.push({ rank: h.rank - 1, nation: h.natA, name: h.nameA, gap: gap(h.gapA, '−'), own: false })
  lines.push({ rank: h.rank, nation: me.athlete.nation, name: me.athlete.last, gap: `Nr. ${play.setup.bibs[me.id] ?? me.index + 1}`, own: true })
  if (h.nameB) lines.push({ rank: h.rank + 1, nation: h.natB, name: h.nameB, gap: gap(h.gapB, '+'), own: false })
  return { rank: h.rank, field: h.field, lap: h.laps > 1 ? `Runde ${h.lap}/${h.laps}` : '', lines }
}
export function Standings() {
  const [table, setTable] = useState(EMPTY)
  useTick(() => {
    const play = director.race; if (!play?.hud.me) return
    const next = tableOf(play); if (JSON.stringify(next) !== JSON.stringify(table)) setTable(next)
  })
  return <div className="stand"><p><b>{table.rank}</b><span>/{table.field}</span><small>{table.lap}</small></p>
    <ol>{table.lines.map((line) => <li key={line.rank} className={line.own ? 'own' : ''}><b>{line.rank}</b>{line.nation ? <Flag n={line.nation} /> : <i />}<span>{line.name}</span><em>{line.gap}</em></li>)}</ol>
  </div>
}
