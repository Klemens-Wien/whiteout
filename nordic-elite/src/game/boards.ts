import type { Venue } from '../data/venues.ts'
import type { Board, BoardRow } from '../render/world/videoWall.ts'
import type { JumpScore } from '../sim/judge.ts'
import { liveGap, type Race, type Racer } from '../sim/race.ts'
import type { JumpHud } from './JumpPlay.ts'

const num = (v: number, digits = 1) => v.toFixed(digits).replace('.', ',')
const LINES = 6
function clock(t: number): string { const s = Math.max(0, t), m = Math.floor(s / 60); return `${m}:${num(s - m * 60).padStart(4, '0')}` }

/** Order of the race around the skier the scene follows. */
export function raceBoard(race: Race, focus: Racer, total: number): Board {
  const order = race.order, at = order.indexOf(focus), from = at < LINES ? 0 : Math.min(at - LINES + 2, order.length - LINES), lead = order[0]!
  const gap = (r: Racer) => (r === lead ? clock(r.finished ? r.time : race.t) : r.finished && lead.finished ? `+${num(r.time - lead.time)}` : r.started ? `+${num(Math.max(0, liveGap(r, lead)))}` : 'am Start')
  const rows = order.slice(from, from + LINES).map((r, i): BoardRow => ({ l: `${from + i + 1}  ${r.athlete.last}`, r: gap(r), flag: r.athlete.nation, bold: r === focus }))
  return { title: lead.finished ? 'ZIEL' : 'RENNEN', tag: `${num(Math.min(Math.max(0, lead.dist), total) / 1000)} / ${num(total / 1000)} km`, rows }
}
export interface Jumper { name: string; nation: string }
/** Jumper on the hill: conditions before the jump, result afterwards. */
export function jumpBoard(who: Jumper | undefined, h: JumpHud, score: JumpScore | null, gate: number): Board {
  const head: BoardRow = { l: who?.name ?? 'Nächster Springer', flag: who?.nation, bold: true }
  if (score) return { title: 'WERTUNG', tag: num(score.total), rows: [head, { l: 'Weite', r: `${num(score.distance)} m` }, { l: 'Haltung', r: num(score.stylePts) }, { l: 'Gesamt', r: num(score.total) }] }
  const speed = h.stage === 'run' && h.phase === 'inrun' ? Math.round(h.speed / 5) * 5 : 0
  return { title: 'SPRINGEN', tag: `Luke ${gate}`, rows: [head, { l: 'Wind', r: `${num(Math.abs(h.wind))} m/s` }, ...(speed ? [{ l: 'Anlauf', r: `${speed} km/h` }] : [])] }
}
/** Shown while nothing runs. */
export const venueBoard = (v: Venue): Board => ({ title: 'NORDIC ELITE', rows: [], note: `${v.place}  ·  Nordische Kombination` })
