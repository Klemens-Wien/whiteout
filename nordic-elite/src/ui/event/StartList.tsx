import type { Competition, Entry } from '../../sim/competition.ts'
import { jumpRating, xcRating } from '../../sim/athlete.ts'
import { Rows, Scroll } from '../kit.tsx'

const mean = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) / values.length)
const strength = (entry: Entry, jump: boolean) => mean(entry.athletes.map((a) => (jump ? jumpRating : xcRating)(a.skills)))

/** Everybody in the order of the next start, with the strength in the discipline that comes first. */
export function StartList({ c }: { c: Competition }) {
  const jump = c.current?.kind !== 'race', order = jump ? c.jumpOrder().map(({ entry, athlete }) => ({ entry, sub: c.def.team > 1 ? `${athlete.first} ${athlete.last}` : undefined })) : c.raceField().map(({ entry }) => ({ entry, sub: c.def.team > 1 ? entry.athletes.map((a) => a.last).join(', ') : undefined }))
  return <div className="stack"><p className="mute small">{jump ? 'Der Beste der Rangliste springt zuletzt.' : 'Die Besten der Rangliste stehen in der ersten Reihe.'} Rechts steht die Stärke {jump ? 'auf der Schanze' : 'in der Loipe'}.</p>
    <Scroll><Rows list={order.map(({ entry, sub }, i) => ({ key: `${entry.id}${i}`, pl: entry.bib, nation: entry.nation, name: entry.name, sub, v: strength(entry, jump), me: entry.isPlayer, top: entry.role === 'leader' }))} /></Scroll></div>
}
