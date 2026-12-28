import { BIB } from '../game/bibs.ts'
import { fullName, type Athlete } from '../sim/athlete.ts'
import type { BibRole } from '../sim/competition.ts'
import { bibRoles, tableOf, type Points, type Trophies } from '../sim/season.ts'
import { Rows } from './kit.tsx'

const SHOWN = 15

/** Best jumper and best skier of the season, with the bib each leader wears in the next event. */
export function SpecialStandings({ ranking, trophies, athletes, me }: { ranking: Points; trophies?: Trophies; athletes: Map<string, Athlete>; me: string }) {
  const roles = bibRoles(ranking, trophies)
  const table = (title: string, points: Points) => <section className="stack"><h2>{title}</h2>
    {Object.keys(points).length === 0 ? <p className="empty">Noch keine Punkte. Die Wertung beginnt mit dem ersten Einzelbewerb.</p>
      : <Rows list={tableOf(points).slice(0, SHOWN).map((t) => { const a = athletes.get(t.id); return { key: t.id, pl: t.rank, nation: a?.nation, name: a ? fullName(a) : t.id, sub: roles[t.id] && BIB_NAME[roles[t.id]!], v: t.points, me: t.id === me, top: t.rank <= 3 } })} />}
  </section>
  return <div className="cols">{table(BIB.jumper.label, trophies?.jump ?? {})}{table(BIB.skier.label, trophies?.ski ?? {})}</div>
}
const BIB_NAME: Record<BibRole, string> = { leader: 'gelbes Trikot', jumper: 'blaues Trikot', skier: 'rotes Trikot' }
