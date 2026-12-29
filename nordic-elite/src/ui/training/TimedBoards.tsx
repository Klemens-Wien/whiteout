import { useMemo } from 'react'
import { venueById } from '../../data/venues.ts'
import { startTrial } from '../../game/flow.ts'
import { fmtNum, fmtValue, parseBoard, weekId, weeklyBoards, type BoardInfo } from '../../sim/trial.ts'
import { BOARDS, useGame } from '../../state/store.ts'
import { placeArt } from '../select/PlacePicker.tsx'

export const WEEK = weekId(new Date())
const better = (b: BoardInfo) => (x: { value: number }, y: { value: number }) => (b.better === 'high' ? y.value - x.value : x.value - y.value)
const aboutOf = (b: BoardInfo) => { const v = venueById(b.venue); return b.kind === 'race' ? `${v.place}, ${fmtNum(v.courses[b.index]!.length / 1000, 2).replace(/0$/, '')} km` : `${v.place}, HS ${v.hills[b.index]!.hs}` }

/** Open boards: everybody has the same athlete, wind and gate. */
function BoardList({ title, boards }: { title: string; boards: BoardInfo[] }) {
  const scores = useGame((s) => s.save.scores), best = useMemo(() => new Map(boards.map((b) => [b.id, scores.filter((s) => s.board === b.id).sort(better(b))[0]])), [scores, boards])
  return <section className="stack" style={{ gap: 8 }}><h2>{title}</h2><div className="pick">{boards.map((b) => { const mine = best.get(b.id); return <button type="button" className="withart" key={b.id} onClick={() => void startTrial(b)}>
    <img src={placeArt(b.venue)} alt="" loading="lazy" decoding="async" /><span className="grow"><b>{b.name}</b><span className="mute small">{aboutOf(b)}</span></span><span className="num">{mine ? fmtValue(b, mine.value) : <span className="mute">offen</span>}</span></button> })}</div></section>
}
const JUMPS = BOARDS.filter((b) => b.kind === 'jump'), RACES = BOARDS.filter((b) => b.kind === 'race'), WEEKLY = weeklyBoards(WEEK).map(parseBoard)
export const Hunts = () => <div className="stack"><p className="mute">Alle starten mit demselben Athleten, demselben Wind und demselben Gate. In der Loipe läuft deine beste Fahrt als Geist mit.</p>
  <div className="cols"><BoardList title="Springen" boards={JUMPS} /><BoardList title="Laufen" boards={RACES} /></div></div>
export const Weekly = () => <div className="stack"><p className="mute">Jede Woche eine Schanze und eine Runde mit eigenem Wetter.</p><BoardList title={`Woche ${WEEK.slice(5)}`} boards={WEEKLY} /></div>
