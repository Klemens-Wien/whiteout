import { useEffect, useState } from 'react'
import { FORMATS } from '../data/rules.ts'
import { NATIONS, nationByCode } from '../data/nations.ts'
import { firstNames } from '../data/roster.ts'
import { HELMETS, HELMET_NAMES, kitOf, look, startSession } from '../game/flow.ts'
import { director } from '../game/director.ts'
import { HAIR_COLORS, SKIN_TONES } from '../render/athlete/materials.ts'
import { overall, type Skills } from '../sim/athlete.ts'
import { AREAS, TIER_NAME, advanceWeek, backgroundEvents, bookEvent, cupOf, newCareer, nextEvent, playable, shapeOf, simulateEvent, weekLabel, type AreaId, type Career, type NewAthlete } from '../sim/career.ts'
import { CUP_NAME, eventCompetition, tableOf } from '../sim/season.ts'
import { fmtNum } from '../sim/trial.ts'
import { game, useGame } from '../state/store.ts'
import { Btn, Facts, Flag, Page, Rows, Scroll, Seg, SkillBars } from './kit.tsx'
import { suitsReady } from '../render/athlete/suits.ts'
import { useMenuStage } from './home/scene.ts'
import { CareerHome, useCareerModel } from './CareerHome.tsx'
import { nameIndex } from './Series.tsx'
import { startPractice } from '../game/training.ts'
import { LENGTHS } from './select/common.tsx'
import { playerControl } from '../input/levels.ts'
import { TurnArea } from './TurnArea.tsx'

const CLUBS: Record<string, string[]> = { AUT: ['SC Hochkogel', 'WSV Tannenalm'], NOR: ['Fjellheim IL', 'Storskog SK'], GER: ['SV Tannbach', 'SC Rotfels'], FIN: ['Lumiseura', 'Kaamos HS'], SLO: ['SK Planjava', 'ND Jezero'], JPN: ['Kitanosawa Ski Club', 'Team Shirayuki'] }
const clubsOf = (n: string) => CLUBS[n] ?? [`Ski Club ${nationByCode(n).name}`, `Nordic Team ${n}`]
export function Create() {
  const [step, setStep] = useState('person'), [o, setO] = useState<NewAthlete>(() => ({ first: '', last: '', nation: game().save.profile.nation || 'AUT', gender: 'm', look: { face: 0, skin: 0, hair: 0, hairColor: 1, build: 0.3, height: 1 }, club: 'SC Hochkogel', bib: 7, helmet: 0, focus: 'even', length: game().save.settings.length })), [turn, setTurn] = useState(0), old = useGame((s) => s.save.career), [sure, setSure] = useState(false)
  const up = (p: Partial<NewAthlete>) => setO({ ...o, ...p }), L = (p: Partial<NewAthlete['look']>) => up({ look: { ...o.look, ...p } }), jump = step === 'gear'
  useMenuStage(async () => {
    const a = { id: 'x', nation: o.nation, gender: o.gender, look: o.look } as never, g = look(a, jump ? 'jump' : 'xc', o.bib), bare = step === 'face' || step === 'person'; g.kit = kitOf(a, o.helmet)
    await suitsReady([o.nation]); const { show } = director; if (!show) return
    show.side = 0.5; show.tallSide = 0; show.arena(bare ? { ...g, outfit: 'podium', bib: undefined } : { ...g, hat: false }, JSON.stringify([o.nation, o.gender, o.look, o.helmet, o.bib, jump, bare]), 'front'); show.part = step === 'face' ? 'face' : null
  }, [o, step])
  useEffect(() => { if (director.show) director.show.turn = turn; return () => { if (director.show) director.show.turn = 0 } }, [turn])
  const ok = o.first.trim().length > 1 && o.last.trim().length > 1, steps = ['person', 'face', 'gear', 'start'], i = steps.indexOf(step)
  const begin = () => { if (old && !sure) { setSure(true); return } const c = newCareer({ ...o, first: o.first.trim(), last: o.last.trim() }, (Date.now() % 1e9) | 0); game().patch((s) => ({ career: c, profile: { ...s.profile, name: s.profile.name || o.first.trim(), nation: o.nation } })); game().go('career') }
  return <Page half="l" title="Neue Karriere" tabs={{ v: step, items: [['person', 'Person'], ['face', 'Aussehen'], ['gear', 'Ausrüstung'], ['start', 'Laufbahn']], set: setStep }} foot={<><span className="small mute grow">{sure ? 'Die laufende Karriere wird überschrieben.' : !ok ? 'Gib Vor- und Nachnamen ein.' : ''}</span>{i < 3 ? <Btn pri id="next" on={() => setStep(steps[i + 1]!)}>Weiter</Btn> : <Btn pri id="begin" off={!ok} on={begin}>{sure ? 'Wirklich beginnen' : 'Karriere beginnen'}</Btn>}</>}>
    <div className="stack" style={{ paddingBottom: 12 }}>
      {step === 'person' && <><div className="cols" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}><div className="field"><label htmlFor="first">Vorname</label><input id="first" type="text" maxLength={16} autoComplete="off" value={o.first} onChange={(e) => up({ first: e.target.value })} /></div><div className="field"><label htmlFor="last">Nachname</label><input id="last" type="text" maxLength={18} autoComplete="off" value={o.last} onChange={(e) => up({ last: e.target.value })} /></div></div>
        <Btn ghost on={() => { const f = firstNames(o.nation, o.gender); up({ first: f[Math.floor(Math.random() * f.length)]!, last: ['Falkner', 'Bergvik', 'Hallstein', 'Nordli', 'Rautio', 'Kovar', 'Lindqvist', 'Tanaka-Weiss'][Math.floor(Math.random() * 8)]! }) }}>Namen vorschlagen</Btn>
        <Seg label="Klasse" v={o.gender} set={(gender) => up({ gender })} items={[['m', 'Männer'], ['w', 'Frauen']]} />
        <div className="field"><label htmlFor="nation">Nation</label><select id="nation" value={o.nation} onChange={(e) => up({ nation: e.target.value, club: clubsOf(e.target.value)[0]! })}>{NATIONS.map((n) => <option key={n.code} value={n.code}>{n.name}</option>)}</select></div><Seg label="Verein" v={o.club} set={(club) => up({ club })} items={clubsOf(o.nation).map((c) => [c, c] as const)} /></>}
      {step === 'face' && <><Seg label="Gesicht" v={o.look.face} set={(face) => L({ face })} items={[0, 1, 2, 3, 4].map((n) => [n, String(n + 1)] as const)} />{o.gender === 'm' && <Seg label="Frisur" v={o.look.hair % 2} set={(hair) => L({ hair })} items={[[0, 'Kurz'], [1, 'Länger']]} />}
        <Swatch label="Haarfarbe" list={HAIR_COLORS} v={o.look.hairColor} set={(hairColor) => L({ hairColor })} /><Swatch label="Hautton" list={SKIN_TONES} v={o.look.skin} set={(skin) => L({ skin })} />
        <Seg label="Körperbau" v={o.look.build} set={(build) => L({ build })} items={[[0.1, 'Schmal'], [0.3, 'Mittel'], [0.75, 'Kräftig']]} /><Seg label="Größe" v={o.look.height} set={(height) => L({ height })} items={[[0.96, 'Klein'], [1, 'Mittel'], [1.05, 'Groß']]} /><Turn v={turn} set={setTurn} /></>}
      {step === 'gear' && <><Swatch label={`Helm: ${HELMET_NAMES[o.helmet]}`} list={HELMETS.map((h) => h || nationByCode(o.nation).kit.helmet)} v={o.helmet} set={(helmet) => up({ helmet })} /><div className="field"><label htmlFor="bib">Startnummer (1–99)</label><input id="bib" type="text" inputMode="numeric" value={o.bib} onChange={(e) => up({ bib: Math.max(1, Math.min(99, Number(e.target.value.replace(/\D/g, '')) || 1)) })} /></div><p className="mute small">Den Anzug stellt das Nationalteam. Die Nummer trägst du in allen Bewerben außerhalb des Weltcups.</p><Turn v={turn} set={setTurn} /></>}
      {step === 'start' && <><Seg label="Stärke" v={o.focus} set={(focus) => up({ focus })} items={[['jump', 'Springer'], ['even', 'Ausgeglichen'], ['xc', 'Läufer']]} /><Seg label="Renndistanz" v={o.length} set={(length) => up({ length })} items={LENGTHS} /><p className="mute small">Kurz: eine Runde, etwa sechs Minuten. Halb: rund 12 Minuten. Original: volle 10 Kilometer in Echtzeit. Zeitabstände werden mitskaliert.</p><p>Du beginnst mit 17 Jahren im Juniorencup. Ein Gesamtplatz unter den ersten zehn bringt dich in den Kontinentalcup, dort öffnen die Top 3 oder zwei Podien den Weg in den Weltcup.</p></>}
    </div>
  </Page>
}
const Swatch = ({ label, list, v, set }: { label: string; list: string[]; v: number; set: (n: number) => void }) => <div className="field"><span className="lab">{label}</span><div className="row wraprow" style={{ gap: 6 }}>{list.map((c, i) => <button type="button" key={i} aria-label={`${label} ${i + 1}`} aria-pressed={i === v} onClick={() => set(i)} style={{ width: 44, height: 44, background: c, borderRadius: 4, boxShadow: i === v ? 'inset 0 0 0 2px var(--bg), 0 0 0 3px var(--ink)' : 'inset 0 0 0 1px #fff3' }} />)}</div></div>
const Turn = ({ v, set }: { v: number; set: (n: number) => void }) => <div className="field"><label htmlFor="turn">Drehen</label><input id="turn" type="range" min={-3.1} max={3.1} step={0.05} value={v} style={{ '--f': `${((v + 3.1) / 6.2) * 100}%` } as never} onChange={(e) => set(Number(e.target.value))} /></div>

/** Career events: personal number outside the World Cup, form and fatigue as multipliers. */
export function careerComp(c: Career, id: string) {
  const e = c.events.find((q) => q.id === id)!, st = game().save.settings, comp = eventCompetition(e, { year: c.year, roster: c.roster, gender: c.athlete.gender, player: c.athlete, length: c.length, ranking: c.cups[e.cup === 'tour' || e.cup === 'champ' ? 'world' : e.cup], trophies: ['world', 'tour', 'champ'].includes(e.cup) ? c.trophies : undefined, shape: { me: shapeOf(c) }, assist: playerControl(st) })
  if (!['world', 'tour', 'champ'].includes(e.cup)) { const me = comp.spec.entries.find((q) => q.isPlayer), other = comp.spec.entries.find((q) => q.bib === c.bib); if (me && other && me !== other) { other.bib = me.bib; me.bib = c.bib } }
  return comp
}
let gains: { k: string; g: Partial<Record<keyof Skills, number>> } | null = null
export function CareerScreen() {
  const c = useGame((s) => s.save.career), tab = useGame((s) => s.tab) || 'home', go = useGame((s) => s.go), patch = useGame((s) => s.patch), [busy, setBusy] = useState('')
  useCareerModel(c, tab === 'home')
  if (!c) return <Create />
  const e = nextEvent(c), today = e && e.week === c.week, table = tableOf(c.cups[cupOf(c.tier)] ?? {}), k = `${c.year}-${c.week}`
  /** Runs the week: the other cups first, then training. */
  const week = async (until?: number) => {
    let n = 0; do {
      let q = game().save.career!; for (const b of backgroundEvents(q)) { setBusy(`${b.name} läuft …`); await new Promise((r) => setTimeout(r, 16)); q = bookEvent(q, b, simulateEvent(q, b)) }
      const r = advanceWeek(q); gains = { k: `${r.career.year}-${r.career.week}`, g: r.gains }; patch(() => ({ career: r.career })); n++; if (r.newSeason) { useGame.getState().say(`Saison ${r.career.year}/${String(r.career.year + 1).slice(2)} beginnt.`); break }
    } while (until && game().save.career!.week < until && n < 20); setBusy('')
  }
  const foot = busy ? <span className="grow">{busy}</span> : today ? <><Btn ghost on={() => { const comp = careerComp(c, e.id); comp.simulateAll(); patch(() => ({ career: bookEvent(c, e, comp) })); useGame.getState().say(`${e.name}: Platz ${comp.final.find((s) => s.entry.isPlayer)?.rank}`) }}>Simulieren</Btn><span className="sp" /><Btn pri id="next" on={() => void startSession(careerComp(c, e.id), { kind: 'career', event: e })}>Zum Wettbewerb</Btn></>
    : <><span className="grow small mute">{e ? `Nächster Start in ${e.week - c.week} ${e.week - c.week === 1 ? 'Woche' : 'Wochen'}` : 'Keine Starts mehr in dieser Saison'}</span>{e && e.week - c.week > 1 && <Btn ghost on={() => void week(e.week)}>Bis zum Start</Btn>}<Btn pri id="week" on={() => void week()}>Woche trainieren</Btn></>
  return <Page half={tab === 'home' ? 'l' : undefined} behind={tab === 'home' ? <TurnArea label="Athlet drehen: ziehen oder Pfeiltasten" /> : undefined} title={`${c.athlete.first} ${c.athlete.last}`} right={<span className="row"><span className="mute small">Woche {c.week}</span><Flag n={c.athlete.nation} /></span>} tabs={{ v: tab, items: [['home', 'Übersicht'], ['training', 'Training'], ['cal', 'Kalender'], ['table', 'Wertung'], ['goals', 'Ziele'], ['hist', 'Laufbahn']], set: (t) => go('career', t) }} foot={foot}>
    {tab === 'home' && <CareerHome career={c} />}
    {tab === 'training' && <div className="cols"><section className="stack"><p className="mute small">Drei Einheiten pro Woche. Belastung bringt Fortschritt und Müdigkeit, Regeneration macht beides nutzbar.</p>{[0, 1, 2].map((i) => <div className="field" key={i}><label htmlFor={`u${i}`}>{i + 1}. Einheit</label><select id={`u${i}`} value={c.plan[i]} onChange={(ev) => { const p = [...c.plan] as Career['plan']; p[i] = ev.target.value as AreaId; patch(() => ({ career: { ...c, plan: p } })) }}>{Object.entries(AREAS).map(([id, a]) => <option key={id} value={id}>{a.name}</option>)}</select><span className="mute small">{AREAS[c.plan[i]!].text}. Belastung {AREAS[c.plan[i]!].load > 0 ? `+${AREAS[c.plan[i]!].load}` : `−${-AREAS[c.plan[i]!].load}`}</span></div>)}
      <Btn on={() => startPractice(c.athlete, c.athlete.nation === 'AUT' ? 'adlerjoch' : 'oberwaldau', c.tier === 'world' ? 0 : 1, 'real')}>Selbst springen{c.drill?.k === k ? ` (${Math.min(3, c.drill.n)}/3)` : ''}</Btn><p className="mute small">Drei eigene Trainingssprünge machen die Woche um 20 % wirksamer.</p></section>
      <section className="stack"><Meter label="Form" v={c.form} good /><Meter label="Müdigkeit" v={c.fatigue} /><SkillBars s={c.athlete.skills} gains={gains?.k === k ? gains.g : undefined} /><p className="mute small">Gesamt {overall(c.athlete.skills)}</p></section></div>}
    {tab === 'cal' && <Scroll key={c.week}><ol className="cal">{c.events.filter((q) => playable(c, q) || q.cup === 'world' || q.cup === 'champ').map((q) => { const p = playable(c, q); return <li key={q.id} className={`${q === e ? 'now' : ''} ${p ? '' : 'off'}`} data-me={q === e || undefined}><span className="wk">Woche<br />{q.week}</span><span className="nm"><b>{q.name}</b><br /><span className="mute small">{FORMATS[q.format].name}, {weekLabel(c.year, q.week)}{p ? '' : `, ${CUP_NAME[q.cup]}`}</span></span><span className="small" style={{ textAlign: 'right' }}>{q.myRank ? <b>{q.myRank}. Platz</b> : q.winner ?? ''}</span></li> })}</ol></Scroll>}
    {tab === 'table' && (table.length ? <Scroll><Rows list={(() => { const idx = nameIndex([...c.roster, c.athlete]); return table.slice(0, 60).map((t) => { const a = idx.get(t.id); return { key: t.id, pl: t.rank, nation: a?.nation, name: a ? `${a.first} ${a.last}` : t.id, v: t.points, v2: t.rank > 1 ? `−${table[0]!.points - t.points}` : '', me: t.id === 'me', top: t.rank <= 3 } }) })()} /></Scroll> : <p className="empty">Der {TIER_NAME[c.tier] === 'Junioren' ? 'Juniorencup' : TIER_NAME[c.tier]} beginnt in Woche {c.events.find((q) => q.cup === cupOf(c.tier))?.week}. Bis dahin steht hier noch nichts.</p>)}
    {tab === 'goals' && <div className="cols">{[true, false].map((s) => <section key={String(s)}><h2>{s ? 'Diese Saison' : 'Langfristig'}</h2>{c.goals.filter((g) => g.season === s).map((g) => <div key={g.id} className={`goal ${g.done ? 'done' : ''}`} style={{ '--w': `${Math.min(100, (g.have / g.need) * 100)}%` } as never}><span>{g.text}</span><span className="num small">{g.done ? 'Erreicht' : g.need > 1 ? `${Math.floor(g.have)}/${g.need}` : ''}</span><i /></div>)}</section>)}</div>}
    {tab === 'hist' && <div className="cols"><section className="stack"><h2>Bestmarken</h2><Facts list={[['Weitester Sprung', c.bests.distance ? `${fmtNum(c.bests.distance)} m` : '–'], ['Beste Punktzahl', c.bests.total ? fmtNum(c.bests.total) : '–'], ['Starts', c.results.length], ['Siege', c.results.filter((r) => r.rank === 1).length]]} /><h2>Saisonen</h2>{c.history.length ? <Rows list={c.history.slice().reverse().map((h) => ({ key: String(h.year), pl: h.rank < 99 ? h.rank : '–', name: `${h.year}/${String(h.year + 1).slice(2)}`, sub: TIER_NAME[h.tier], v: `${h.points} P.`, v2: `Stärke ${h.ov}`, top: h.rank <= 3 }))} /> : <p className="mute">Die erste Saison läuft noch.</p>}</section>
      <section className="stack"><h2>Erfolge</h2>{c.honours.length ? <ul className="stack" style={{ gap: 0 }}>{c.honours.map((h, i) => <li key={i} className="row" style={{ minHeight: 42, borderBottom: '1px solid var(--line)' }}><span style={{ width: 14, height: 14, flex: 'none', borderRadius: h.kind === 'step' || h.kind === 'cup' ? 2 : 7, background: { gold: '#e8bf3c', silver: '#c7d6e8', bronze: '#b97a45', cup: '#e8bf3c', step: '#7db8ec' }[h.kind] }} /><span className="grow">{h.text}</span><span className="mute small num">{h.year}</span></li>)}</ul> : <p className="mute">Noch keine Medaillen, Siege oder Aufstiege.</p>}<Btn ghost bad on={() => go('create')}>Neue Karriere anlegen</Btn></section></div>}
  </Page>
}
const Meter = ({ label, v, good }: { label: string; v: number; good?: boolean }) => <div className="bar"><span>{label}</span><b>{Math.round(v)}</b><i style={{ '--w': `${v}%`, '--c': good ? (v > 60 ? 'var(--go)' : 'var(--ink)') : v > 45 ? 'var(--hot)' : 'var(--ink)' } as never} /></div>
