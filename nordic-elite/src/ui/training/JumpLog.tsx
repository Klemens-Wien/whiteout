import { useMemo, useState } from 'react'
import { venueById } from '../../data/venues.ts'
import type { JumpNote } from '../../state/save.ts'
import { fmtNum, fmtTime } from '../../sim/trial.ts'
import { useGame } from '../../state/store.ts'
import { Facts } from '../kit.tsx'
import { LossBars } from './LossBars.tsx'

const W = 440, H = 170, PAD = { left: 40, right: 34, top: 14, bottom: 14 }, SHOWN = 40
const PARTS = ['Anlauf', 'Absprung', 'Flug', 'Landung']
const FOCUS_NAME = { full: 'Ganz', table: 'Absprung', air: 'Flug', landing: 'Landung' }
const keyOf = (n: JumpNote) => `${n.venue}:${n.hill}`
const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)
const day = (iso: string) => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.`

/** Distances of the last jumps on one hill against K point and hill size. */
function Distances({ list, k, hs }: { list: JumpNote[]; k: number; hs: number }) {
  const [at, setAt] = useState<number | null>(null), low = Math.min(k * 0.85, ...list.map((n) => n.distance)) - 2, high = Math.max(hs, ...list.map((n) => n.distance)) + 3
  const x = (i: number) => PAD.left + ((i + 0.5) / Math.max(8, list.length)) * (W - PAD.left - PAD.right), y = (d: number) => PAD.top + ((high - d) / (high - low)) * (H - PAD.top - PAD.bottom)
  const near = (e: React.PointerEvent<SVGSVGElement>) => { const box = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - box.left) / box.width) * W; setAt(list.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0)) }
  const line = (d: number, name: string) => <g key={name}><path className="ref" d={`M${PAD.left} ${y(d)}H${W - PAD.right}`} /><text x={W - PAD.right + 6} y={y(d) + 5}>{name}</text><text x={PAD.left - 6} y={y(d) + 5} textAnchor="end">{d}</text></g>
  const n = at === null ? null : list[at]
  return <figure className="jlog"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weiten der letzten Sprünge" onPointerMove={near} onPointerDown={near} onPointerLeave={() => setAt(null)}>
    {line(k, 'K')}{line(hs, 'HS')}{n && <path className="cross" d={`M${x(at!)} ${PAD.top}V${H - PAD.bottom}`} />}
    {list.map((q, i) => (q.crashed ? <path key={i} className="fall" d={`M${x(i) - 5} ${y(q.distance) - 5}l10 10m0 -10l-10 10`} /> : <circle key={i} className={i === at ? 'dot on' : 'dot'} cx={x(i)} cy={y(q.distance)} r={i === at ? 7 : 5} />))}</svg>
    <figcaption>{n ? <><b>{fmtNum(n.distance)} m</b>, {n.crashed ? 'Sturz' : `${fmtNum(n.points)} Punkte`}, Gate {n.gate + 1}, Wind {fmtNum(n.wind)} m/s, {day(n.at)}</> : list.some((q) => q.crashed) ? 'Punkt: gestanden, Kreuz: Sturz' : 'Links die ältesten, rechts die neuesten Sprünge'}</figcaption></figure>
}
function JumpBook({ all }: { all: JumpNote[] }) {
  const keys = useMemo(() => [...new Set(all.toReversed().map(keyOf))], [all]), [key, setKey] = useState(keys[0]!), [venueId, hill] = key.split(':'), venue = venueById(venueId!), spec = venue.hills[Number(hill)]!
  const list = all.filter((n) => keyOf(n) === key), full = list.filter((n) => n.focus === 'full'), recent = list.slice(-SHOWN), stood = list.filter((n) => !n.crashed), last = full.slice(-10)
  return <><div className="field"><label htmlFor="loghill">Schanze</label><select id="loghill" value={key} onChange={(e) => setKey(e.target.value)}>{keys.map((k) => { const [v, h] = k.split(':'), q = venueById(v!); return <option key={k} value={k}>{q.place}, HS {q.hills[Number(h)]!.hs}</option> })}</select></div>
    <div className="cols"><section className="stack"><Distances key={key} list={recent} k={spec.k} hs={spec.hs} />
      <Facts list={[['Sprünge', list.length], ['Weitester', stood.length ? `${fmtNum(Math.max(...stood.map((n) => n.distance)))} m` : '–'], ['Telemark', `${Math.round((list.filter((n) => n.telemark).length / list.length) * 100)} %`]]} />
      {last.length > 0 && <><h2>Wo du Meter lässt</h2><LossBars list={PARTS.map((name, i) => ({ name, lost: mean(last.map((n) => n.lost[i]!)) }))} /><p className="mute small">Mittel der letzten {last.length === 1 ? 'Übung' : `${last.length} ganzen Sprünge`} gegen einen fehlerfreien Sprung.</p></>}</section>
    <section><div className="scrollx"><table className="ctable num"><thead><tr><th>Tag</th><th>Übung</th><th>Weite</th><th>Punkte</th><th>Gate</th><th>Wind</th></tr></thead><tbody>{list.slice(-20).toReversed().map((n, i) => <tr key={i}><td>{day(n.at)}</td><td>{FOCUS_NAME[n.focus]}</td><td>{fmtNum(n.distance)} m{n.crashed ? ', Sturz' : ''}</td><td>{fmtNum(n.points)}</td><td>{n.gate + 1}</td><td>{fmtNum(n.wind)}</td></tr>)}</tbody></table></div></section></div></>
}
function RunBook() {
  const runs = useGame((s) => s.save.training.runs), groups = useMemo(() => { const map = new Map<string, typeof runs>(); for (const r of runs) map.set(r.key, [...(map.get(r.key) ?? []), r]); return [...map.values()].toReversed() }, [runs])
  if (!groups.length) return <p className="mute">Noch keine Läufe. Starte im Langlauftraining.</p>
  return <div className="scrollx"><table className="ctable num"><thead><tr><th>Ort und Abschnitt</th><th>Bestzeit</th><th>Zuletzt</th><th>Läufe</th></tr></thead><tbody>{groups.map((g) => { const r = g.at(-1)!; return <tr key={r.key}><td>{venueById(r.venue).place}, {r.part}{r.tired ? ', müde Beine' : ''}<br /><span className="mute small">{r.name}</span></td><td>{fmtTime(Math.min(...g.map((q) => q.time)), 2)}</td><td>{fmtTime(r.time, 2)}</td><td>{g.length}</td></tr> })}</tbody></table></div>
}
export function LogBook() {
  const jumps = useGame((s) => s.save.training.jumps)
  return <div className="stack" style={{ gap: 24 }}><section className="stack"><h2>Sprünge</h2>{jumps.length ? <JumpBook all={jumps} /> : <p className="mute">Noch keine Sprünge. Starte im Sprungtraining, hier siehst du dann deine Weiten und wo du Meter lässt.</p>}</section>
    <section className="stack"><h2>Läufe</h2><RunBook /></section></div>
}
