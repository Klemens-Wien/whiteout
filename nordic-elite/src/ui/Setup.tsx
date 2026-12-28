import { useMemo, useState } from 'react'
import { FORMATS, type FormatId, type LengthId } from '../data/rules.ts'
import { VENUES, rollConditions, venueById } from '../data/venues.ts'
import { practice, startSession, startTrial } from '../game/flow.ts'
import { overall, type Athlete, type Gender } from '../sim/athlete.ts'
import { Competition, individualEntries } from '../sim/competition.ts'
import { hashSeed } from '../sim/rng.ts'
import { eventCompetition, fieldFor, isJunior, makeSeries, type CupId, type SeasonEvent } from '../sim/season.ts'
import { fmtValue, parseBoard, weekId, weeklyBoards } from '../sim/trial.ts'
import type { Conditions } from '../sim/wind.ts'
import { BOARDS, game, roster, useGame } from '../state/store.ts'
import { Btn, Flag, Page, Rows, Seg, WEATHER } from './kit.tsx'

const F = Object.values(FORMATS)
export const LENGTHS: [LengthId, string][] = [['short', 'Kurz'], ['half', 'Halb'], ['full', 'Original']]
export const LEVELS: [number, string][] = [[-14, 'Leicht'], [-6, 'Mittel'], [0, 'Elite'], [4, 'Hart']]
/** Athlete the player starts with outside the career. */
export function myAthlete(gender?: Gender): Athlete {
  const s = game().save, all = roster(), g = gender ?? s.quick.gender; if (s.quick.athlete === 'me' && s.career && s.career.athlete.gender === g) return s.career.athlete
  return all.find((a) => a.id === s.quick.athlete && a.gender === g) ?? all.filter((a) => a.gender === g && a.nation === (s.profile.nation || 'AUT')).sort((a, b) => overall(b.skills) - overall(a.skills))[0] ?? all.find((a) => a.gender === g)!
}
export const AthletePick = ({ g }: { g: Gender }) => { useGame((s) => s.save.quick); const a = myAthlete(g); return <div className="field"><span className="lab">Athlet</span><button type="button" className="slab" onClick={() => game().go('athletes', 'pick')}><span><b>{a.first} {a.last}</b><small>Sprung {Math.round((a.skills.jumpPower + a.skills.jumpTech + a.skills.flight + a.skills.landing) / 4)}, Langlauf {Math.round((a.skills.xcSpeed + a.skills.endurance + a.skills.sprint + a.skills.xcTech) / 4)}</small></span><Flag n={a.nation} /></button></div> }
let mem = { venue: 'adlerjoch', hill: 0, format: 'gundersen' as FormatId, weather: 'auto' as 'auto' | Conditions['weather'], cup: 'world' as CupId }
export const preset = (p: Partial<typeof mem>) => { mem = { ...mem, ...p } }

export function Quick() {
  const st = useGame((s) => s.save.settings), setting = useGame((s) => s.setting), quick = useGame((s) => s.save.quick), patch = useGame((s) => s.patch), [o, setO] = useState(mem), up = (p: Partial<typeof mem>) => { mem = { ...o, ...p }; setO(mem) }, v = venueById(o.venue), d = FORMATS[o.format]
  const start = () => {
    const seed = hashSeed(Date.now(), o.venue, o.format), a = myAthlete(quick.gender), year = game().save.year, e: SeasonEvent = { id: 'quick', week: 1, cup: o.cup, venue: o.venue, hill: o.hill, format: o.format, seed, name: `${d.name} ${v.place}` }
    let player: Athlete | undefined = a; if (o.cup === 'junior' && !isJunior(a, year)) player = roster().filter((q) => q.gender === a.gender && isJunior(q, year)).sort((x, y) => Number(y.nation === a.nation) - Number(x.nation === a.nation) || overall(y.skills) - overall(x.skills))[0]
    const c = eventCompetition(e, { year, roster: roster(), gender: quick.gender, player, length: st.length, assist: { balance: st.balance, corner: st.corner }, size: st.field, level: st.level })
    if (o.weather !== 'auto') { const k = rollConditions(v, seed); const w = o.weather, spec = { ...c.spec, cond: { ...k, weather: w, hour: w === 'night' ? 19 : 12, snow: w === 'snow' ? 'fresh' as const : k.snow === 'fresh' ? 'packed' as const : k.snow } }; void startSession(new Competition(spec), { kind: 'quick' }); return }
    void startSession(c, { kind: 'quick' })
  }
  return <Page title="Schnelles Spiel" foot={<><span className="mute small grow">{d.blurb}</span><Btn pri id="start" on={start}>Zum Wettbewerb</Btn></>}>
    <div className="cols"><section className="stack">
      <Seg label="Austragungsort" v={o.venue} set={(venue) => up({ venue, hill: 0 })} items={VENUES.map((q) => [q.id, q.place] as const)} />
      <Seg label="Schanze" v={o.hill} set={(hill) => up({ hill })} items={v.hills.map((h, i) => [i, `${h.name}, K${h.k}`] as const)} />
      <Seg label="Format" v={o.format} set={(format) => up({ format })} items={F.map((f) => [f.id, f.short] as const)} />
      <Seg label="Wetter" v={o.weather} set={(weather) => up({ weather })} items={[['auto', 'Zufall'], ...Object.entries(WEATHER)] as [typeof o.weather, string][]} />
    </section><section className="stack">
      <Seg label="Klasse" v={quick.gender} set={(gender) => patch(() => ({ quick: { ...quick, gender } }))} items={[['m', 'Männer'], ['w', 'Frauen']]} />
      <AthletePick g={quick.gender} />
      <Seg label="Starterfeld" v={o.cup} set={(cup) => up({ cup })} items={[['world', 'Weltelite'], ['junior', 'Junioren'], ['nation', 'Nationale Meisterschaft']]} />
      <Seg label="Gegner" v={st.level} set={(level) => setting({ level })} items={LEVELS} />
      <Seg label="Renndistanz" v={st.length} set={(length) => setting({ length })} items={LENGTHS} />
      <Seg label="Größe des Feldes" v={st.field} set={(field) => setting({ field })} items={[[12, '12'], [20, '20'], [30, '30'], [40, '40']]} />
    </section></div>
  </Page>
}
const SPECIAL: [FormatId, string][] = [['elimination', 'Elimination'], ['compact', 'Compact'], ['mass', 'Massenstart'], ['prolog', 'Prolog'], ['gundersen2', 'Gundersen mit zwei Sprüngen'], ['team', 'Team'], ['teamsprint', 'Team Sprint'], ['mixed', 'Mixed Team']]
export function Comps() {
  const tab = useGame((s) => s.tab) || 'series', go = useGame((s) => s.go), cup = useGame((s) => s.save.cup), open = cup && cup.index < cup.events.length
  return <Page title="Wettbewerbe" tabs={{ v: tab, items: [['series', 'Turniere'], ['single', 'Einzelbewerbe'], ['own', 'Eigenes Turnier']], set: (t) => go('comps', t) }}>
    {tab === 'own' ? <Own /> : tab === 'single' ? <div className="pick">{([...SPECIAL.map(([f, n]) => [n, FORMATS[f].blurb, () => { preset({ format: f, cup: 'world' }); go('quick') }]), ['Juniorenrennen', 'Der Nachwuchs auf der Normalschanze.', () => { preset({ format: 'gundersen', cup: 'junior', venue: 'oberwaldau', hill: 1 }); go('quick') }], ['Nationale Meisterschaft', 'Nur Starter aus dem eigenen Land.', () => { preset({ format: 'gundersen', cup: 'nation', hill: 1 }); go('quick') }]] as [string, string, () => void][]).map(([n, t, f]) => <button type="button" key={n} onClick={f}><span><b>{n}</b><span className="mute small">{t}</span></span></button>)}</div>
      : <div className="stack">{open && <button type="button" className="slab" onClick={() => go('series', 'cup')}><span><b>{cup.name} fortsetzen</b><small>Bewerb {cup.index + 1} von {cup.events.length}: {cup.events[cup.index]!.name}</small></span></button>}
        <NewSeries kinds={[['champ', 'Weltmeisterschaft', 'Fünf Bewerbe an einem Ort: zwei Einzel, Massenstart, Mixed und Team. Es zählen Medaillen.'], ['tour', 'Drei-Täler-Tour', 'Drei Tage, drei Orte, ein Gesamtsieg.']]} replace={!!open} /></div>}
  </Page>
}
export function NewSeries({ kinds, replace, slot = 'cup' }: { kinds: ['champ' | 'tour' | 'world', string, string][]; replace: boolean; slot?: 'cup' | 'series' }) {
  const [k, setK] = useState(kinds[0]![0]), st = useGame((s) => s.save.settings), setting = useGame((s) => s.setting), quick = useGame((s) => s.save.quick), patch = useGame((s) => s.patch), go = useGame((s) => s.go)
  return <div className="cols"><section className="stack"><div className="pick">{kinds.map(([id, n, t]) => <button type="button" key={id} className={id === k ? 'on' : ''} onClick={() => setK(id)}><span><b>{n}</b><span className="mute small">{t}</span></span></button>)}</div></section>
    <section className="stack"><Seg label="Klasse" v={quick.gender} set={(gender) => patch(() => ({ quick: { ...quick, gender } }))} items={[['m', 'Männer'], ['w', 'Frauen']]} /><AthletePick g={quick.gender} /><Seg label="Gegner" v={st.level} set={(level) => setting({ level })} items={LEVELS} /><Seg label="Renndistanz" v={st.length} set={(length) => setting({ length })} items={LENGTHS} />
      <Btn pri id="start" on={() => { const s = makeSeries(k, { seed: hashSeed(Date.now(), k), year: game().save.year, athlete: myAthlete(quick.gender), length: st.length }); patch(() => ({ [slot]: s })); go('series', slot) }}>{replace ? 'Neu beginnen (ersetzt das laufende)' : 'Beginnen'}</Btn></section></div>
}
function Own() {
  const [list, setList] = useState<{ venue: string; hill: number; format: FormatId }[]>([{ venue: 'adlerjoch', hill: 0, format: 'gundersen' }, { venue: 'skarvdal', hill: 1, format: 'compact' }]), [name, setName] = useState('Mein Turnier'), quick = useGame((s) => s.save.quick), patch = useGame((s) => s.patch), st = useGame((s) => s.save.settings)
  const up = (i: number, p: Partial<(typeof list)[number]>) => setList(list.map((q, k) => (k === i ? { ...q, ...p } : q)))
  return <div className="stack"><div className="cols"><div className="field"><label htmlFor="cup-name">Name des Turniers</label><input id="cup-name" type="text" maxLength={32} value={name} onChange={(e) => setName(e.target.value)} /></div><AthletePick g={quick.gender} /></div>
    {list.map((e, i) => <div key={i} className="row wraprow" style={{ background: 'var(--p)', padding: 10 }}><b className="num" style={{ width: 22 }}>{i + 1}</b>
      <div className="field grow" style={{ minWidth: 150 }}><label htmlFor={`v${i}`}>Ort</label><select id={`v${i}`} value={e.venue} onChange={(q) => up(i, { venue: q.target.value, hill: 0 })}>{VENUES.map((v) => <option key={v.id} value={v.id}>{v.place}</option>)}</select></div>
      <div className="field grow" style={{ minWidth: 150 }}><label htmlFor={`h${i}`}>Schanze</label><select id={`h${i}`} value={e.hill} onChange={(q) => up(i, { hill: Number(q.target.value) })}>{venueById(e.venue).hills.map((h, k) => <option key={k} value={k}>{h.name}, K{h.k}</option>)}</select></div>
      <div className="field grow" style={{ minWidth: 150 }}><label htmlFor={`f${i}`}>Format</label><select id={`f${i}`} value={e.format} onChange={(q) => up(i, { format: q.target.value as FormatId })}>{F.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
      {list.length > 1 && <Btn ghost on={() => setList(list.filter((_, k) => k !== i))}>Entfernen</Btn>}</div>)}
    <div className="row wraprow"><Btn off={list.length >= 12} on={() => setList([...list, { ...list.at(-1)!, venue: VENUES[list.length % VENUES.length]!.id, hill: 0 }])}>Bewerb hinzufügen</Btn><Btn pri id="start" on={() => { patch(() => ({ cup: makeSeries('custom', { seed: hashSeed(Date.now(), 'own'), year: game().save.year, athlete: myAthlete(quick.gender), length: st.length, events: list, name: name.trim() || 'Eigenes Turnier' }) })); game().go('series', 'cup') }}>Turnier starten</Btn></div></div>
}
export const WEEK = weekId(new Date())
export function Training() {
  const tab = useGame((s) => s.tab) || 'jump', go = useGame((s) => s.go), scores = useGame((s) => s.save.scores), quick = useGame((s) => s.save.quick), [v, setV] = useState('adlerjoch'), [h, setH] = useState(0), [w, setW] = useState<'calm' | 'real' | 'storm'>('calm'), [g, setG] = useState(0), best = useMemo(() => new Map(BOARDS.map((b) => [b.id, scores.filter((s) => s.board === b.id).sort((x, y) => (b.better === 'high' ? y.value - x.value : x.value - y.value))[0]])), [scores]), ven = venueById(v), weekly = weeklyBoards(WEEK).map(parseBoard)
  const line = (b: (typeof BOARDS)[number], sub: string) => <button type="button" key={b.id} onClick={() => void startTrial(b)}><span><b>{b.name}</b><span className="mute small">{sub}</span></span><span className="num">{best.get(b.id) ? fmtValue(b, best.get(b.id)!.value) : <span className="mute">offen</span>}</span></button>
  return <Page title="Training" tabs={{ v: tab, items: [['jump', 'Sprungtraining'], ['trial', 'Bestenjagd Sprung'], ['race', 'Zeitfahren'], ['week', 'Wochenaufgabe']], set: (t) => go('training', t) }} foot={tab === 'jump' ? <><span className="mute small grow">Beliebig viele Sprünge, jeder mit neuem Wind.</span><Btn pri id="start" on={() => startPractice(myAthlete(quick.gender), v, h, w, g)}>Auf die Schanze</Btn></> : undefined}>
    {tab === 'jump' ? <div className="cols"><section className="stack"><Seg label="Ort" v={v} set={(q) => { setV(q); setH(0) }} items={VENUES.map((q) => [q.id, q.place] as const)} /><Seg label="Schanze" v={h} set={setH} items={ven.hills.map((q, i) => [i, `${q.name}, K${q.k}`] as const)} /></section><section className="stack"><AthletePick g={quick.gender} /><Seg label="Wind" v={w} set={setW} items={[['calm', 'Ruhig'], ['real', 'Wie im Bewerb'], ['storm', 'Böig']]} /><Seg label="Anlauf" v={g} set={setG} items={[[-3, 'Kürzer'], [0, 'Jury-Gate'], [2, 'Länger']]} /></section></div>
      : <div className="stack"><p className="mute">{tab === 'week' ? 'Jede Woche eine neue Schanze und eine neue Runde mit eigenem Wetter. Alle starten mit demselben Athleten.' : tab === 'race' ? 'Eine Runde gegen die Uhr. Deine beste Fahrt läuft als Geist mit.' : 'Gleicher Athlet, gleicher Wind, gleiches Gate: Hier zählt nur dein Sprung.'}</p>
        <div className="pick">{tab === 'week' ? weekly.map((b) => line(b, `${venueById(b.venue).place}, ${b.kind === 'jump' ? 'Sprung' : 'Zeitfahren'}`)) : BOARDS.filter((b) => b.kind === (tab === 'race' ? 'race' : 'jump')).map((b) => line(b, `${venueById(b.venue).place}, ${b.kind === 'race' ? `${venueById(b.venue).courses[b.index]!.length} m` : `K${venueById(b.venue).hills[b.index]!.k}`}`))}</div></div>}
  </Page>
}
export function startPractice(a: Athlete, venue: string, hill: number, wind: 'calm' | 'real' | 'storm', gate: number) {
  const v = venueById(venue), seed = hashSeed(Date.now(), 'practice'), k = rollConditions(v, seed), cond: Conditions = { ...k, weather: k.weather === 'fog' ? 'cloud' : k.weather, wind: wind === 'calm' ? { mean: 0.1, gust: 0.25, cross: 0.1 } : wind === 'storm' ? { mean: k.wind.mean, gust: 2, cross: 1.5 } : k.wind }, s = game().save.settings
  const c = new Competition({ id: 'practice', name: 'Training', venue: v, hillIndex: hill, format: 'gundersen', gender: a.gender, length: 'short', seed, cond, entries: individualEntries([a], a.id), pressure: 0, assist: { balance: s.balance, corner: s.corner } }); c.gate = Math.max(0, Math.min(c.hill.spec.gates - 1, c.gate + gate)); void practice(c)
}
export { Rows, fieldFor }
