import { useMemo, useRef, useState } from 'react'
import { director } from '../game/director.ts'
import { afterJump, againTrial, endRace, endWatch, leave, startTrial } from '../game/flow.ts'
import type { JumpHud } from '../game/JumpPlay.ts'
import type { RaceHud } from '../game/RacePlay.ts'
import { nationByCode } from '../data/nations.ts'
import type { JumpScore } from '../sim/judge.ts'
import { clamp } from '../sim/math.ts'
import { betterThan, encodeChallenge, fmtGap, fmtNum, fmtTime, fmtValue } from '../sim/trial.ts'
import { useGame } from '../state/store.ts'
import { Btn, Flag, Icon, IconBtn, profilePath, useTick } from './kit.tsx'
import { cycleCamera } from '../game/cameras.ts'
import { config } from '../input/input.ts'
import { keyName } from '../input/actions.ts'
import { jumpCue } from './pad/cue.ts'
import { PushRing } from './pad/PushRing.tsx'
import { Pad, coarse } from './Touch.tsx'
import { LessonPanel } from './Tutorial.tsx'
import { submitScore, online } from '../net/client.ts'

const txt = (r: { current: HTMLElement | null }, s: string) => { if (r.current && r.current.textContent !== s) r.current.textContent = s }
const PlayButtons = () => <><IconBtn i="camera" label="Kamera wechseln" on={cycleCamera} /><IconBtn i="pause" label="Pause" on={() => { useGame.getState().set({ paused: true }); if (director.play) director.play.paused = true }} /></>
const pushKey = () => keyName(config.keys.push[0] ?? 'Space')

export function JumpHudView() {
  const ses = useGame((s) => s.session)!, tips = useGame((s) => s.save.settings.tips), [stage, setStage] = useState<JumpHud['stage']>('intro'), [tip, setTip] = useState(''), isT = useMemo(coarse, [])
  const spd = useRef<HTMLElement>(null), dot = useRef<SVGCircleElement>(null), ring = useRef<HTMLDivElement>(null), cue = useRef<HTMLDivElement>(null), fill = useRef<HTMLElement>(null), call = useRef<HTMLDivElement>(null), wind = useRef<HTMLSpanElement>(null), arrow = useRef<SVGGElement>(null), sub = useRef<HTMLElement>(null), cueTxt = useRef<HTMLParagraphElement>(null)
  const play = director.jump, comp = ses.comp, who = play && comp && (ses.phase === 'watch' ? ses.row : null), me = who ? { a: who.athlete, bib: who.entry.bib } : comp && ses.phase !== 'watch' ? (() => { const o = comp.current?.kind === 'jump' ? comp.jumpOrder()[ses.order] : undefined, e = o ?? (ses.row ? { entry: ses.row.entry, athlete: ses.row.athlete } : { entry: comp.spec.entries[0]!, athlete: comp.spec.entries[0]!.athletes[0]! }); return { a: e.athlete, bib: e.entry.bib } })() : null
  useTick(() => {
    const p = director.jump; if (!p) return; const h = p.hud; if (h.stage !== stage) setStage(h.stage); const ai = p.setup.control === 'ai', fly = h.phase === 'flight', inr = h.stage === 'run' && h.phase === 'inrun'
    txt(spd, fly || h.phase === 'outrun' || h.phase === 'done' ? fmtNum(h.dist, 1) : h.speed.toFixed(0)); txt(sub, fly || h.phase === 'outrun' || h.phase === 'done' ? 'm' : 'km/h')
    if (ring.current) ring.current.style.opacity = (inr || fly) && !ai ? '1' : '0'
    if (dot.current) { dot.current.setAttribute('cx', String(60 + clamp(h.r, -1.15, 1.15) * 42)); dot.current.setAttribute('cy', String(60 - clamp(h.p, -1.15, 1.15) * 42)); const d = Math.hypot(h.p, h.r); dot.current.setAttribute('fill', d < 0.3 ? '#f4f8fd' : d < 0.6 ? '#f2c531' : '#ea5455') }
    const eta = inr ? h.eta : fly && h.mode === 'none' ? h.ttg : 9, vis = eta < 1.4 && !ai && (inr ? Number.isNaN(p.state.pressErr) || !p.state.pressed : true); if (cue.current) cue.current.style.opacity = vis ? '1' : '0'; if (fill.current) fill.current.style.width = `${clamp(1 - eta / 1.4, 0, 1) * 100}%`; txt(cueTxt, inr ? jumpCue(p).label : 'Landung setzen')
    txt(wind, `${fmtNum(Math.abs(h.wind), 1)} m/s`); if (arrow.current) arrow.current.style.transform = `rotate(${Math.atan2(h.cross, -h.wind) * 57.3}deg)`
    let big = '', small = ''
    if (h.stage === 'ready') { big = h.light === 2 ? `${Math.ceil(h.clock)}` : ''; small = ai ? '' : h.light === 2 ? (isT ? (h.release ? 'Rechts drücken und halten' : 'Rechts tippen') : `${pushKey()}${h.release ? ' halten' : ''}: Abfahrt`) : 'Warte auf Grün' } else if (h.stage === 'replay') big = 'Wiederholung'
    if (call.current) { const k = big + small; if (call.current.dataset.k !== k) { call.current.dataset.k = k; call.current.replaceChildren(big, ...(small ? [Object.assign(document.createElement('small'), { textContent: small })] : [])) } }
    if (tips && !ai && ses.ctx.kind !== 'lesson') { const t = h.stage === 'ready' || h.stage === 'intro' ? '' : inr ? (h.eta > 1.6 ? (h.release && !h.down ? 'Gedrückt halten: tiefe Hocke, mehr Tempo.' : `Halte den Punkt in der Mitte (${isT ? 'linker Daumen' : 'Pfeiltasten'}).`) : `${h.release ? 'Loslassen' : 'Drücken'}, wenn der Balken das grüne Feld erreicht.`) : fly ? (h.ttg > 1.5 ? 'Ruhig bleiben. Leicht nach vorn trägt weiter, zu viel kippt.' : h.mode === 'none' ? (isT ? 'Telemark, sobald sich der Ring schließt.' : `${pushKey()}: Telemark, sobald der Balken grün wird.`) : '') : h.phase === 'outrun' && h.stage === 'run' ? 'Gleichgewicht halten bis zum Auslauf.' : ''; if (t !== tip) setTip(t) }
  })
  const b = play?.setup.beat ?? 0, h = play?.setup.env.hill.spec
  return <>
    <div className="hud" data-lesson={ses.ctx.kind === 'lesson' || undefined} data-stage={stage} data-card={ses.phase === 'card' || ses.phase === 'trialcard' || undefined}>
      <div className="tl">{me && <div className="name"><span className="no">{me.bib}</span><Flag n={me.a.nation} /><span>{me.a.first[0]}. {me.a.last}</span></div>}{h && <p className="sub">{h.name}, K{h.k}{play ? `, Gate ${play.setup.env.gate + 1}` : ''}{b > 0 ? `, Führung ab ${fmtNum(b)} m` : ''}</p>}</div>
      <div className="tr"><div className="wind"><svg viewBox="0 0 24 24"><g ref={arrow} style={{ transformOrigin: '12px 12px' }}><path d="M12 21V4M6 10l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></g></svg><span ref={wind} /></div><PlayButtons /></div>
      <div className="call" ref={call} aria-live="off" />
      {tips && tip && <p className="tip">{tip}</p>}
      <div className="cuew" ref={cue}><p ref={cueTxt} /><div className="cue"><i ref={fill} /><b /></div></div>
      <div className="ring" ref={ring}><svg viewBox="0 0 120 120" width="100%"><circle cx="60" cy="60" r="54" fill="#0a142488" stroke="#ffffff66" strokeWidth="2" /><circle cx="60" cy="60" r="15" fill="none" stroke="#fff" strokeWidth="2" /><path d="M60 8v14M60 98v14M8 60h14M98 60h14" stroke="#ffffff66" strokeWidth="2" /><circle ref={dot} cx="60" cy="60" r="8" /></svg></div>
      <div className="big" style={{ display: ses.phase === 'card' || ses.phase === 'trialcard' ? 'none' : 'block' }}><b ref={spd} /><small ref={sub} /></div>
      {ses.phase === 'card' && stage !== 'replay' && <JumpCard />}{ses.phase === 'trialcard' && stage !== 'replay' && <TrialCard />}
      {ses.phase === 'watch' && stage === 'landed' && <div className="card"><JumpSheet score={ses.row!.score} /><div className="row"><Btn pri on={endWatch}>Zurück zum Ergebnis</Btn></div></div>}
    </div>
    {ses.ctx.kind === 'lesson' && stage !== 'replay' && <LessonPanel id={ses.ctx.id} />}
    {isT && ses.phase === 'jump' && stage !== 'landed' && <Pad kind="jump" />}
  </>
}
const timing = (t: number) => (Math.abs(t) < 0.02 ? 'perfekt' : `${fmtNum(Math.abs(t), 2)} s zu ${t > 0 ? 'früh' : 'spät'}`)
export const JumpSheet = ({ score: s }: { score: JumpScore }) => <>
  <div className="row between"><p><b style={{ fontSize: 34, fontWeight: 850, fontStretch: '110%', lineHeight: 1 }}>{fmtNum(s.distance)} m</b></p><p style={{ textAlign: 'right', lineHeight: 1.15 }}><b style={{ fontSize: 24 }}>{fmtNum(s.total)}</b><br /><span className="mute small">Punkte</span></p></div>
  <div className="marks" aria-label="Haltungsnoten">{s.marks.map((m, i) => <span key={i} className={s.counted[i] ? '' : 'x'}>{fmtNum(m)}</span>)}</div>
  <dl className="sum small"><dt>Weite</dt><dd>{fmtNum(s.distancePts)}</dd>{s.stylePts > 0 && <><dt>Haltung</dt><dd>{fmtNum(s.stylePts)}</dd></>}<dt>Wind ({fmtNum(s.windAvg)} m/s {s.windAvg >= 0 ? 'Aufwind' : 'Rückenwind'})</dt><dd>{fmtNum(s.windPts)}</dd><dt>Gate</dt><dd>{fmtNum(s.gatePts)}</dd><dt>Absprung ({fmtNum(s.takeoffKmh)} km/h)</dt><dd>{timing(s.timing)}</dd><dt>Landung</dt><dd>{s.crashed ? <span className="hot">Sturz</span> : s.telemark ? 'Telemark' : 'ohne Telemark'}</dd></dl>
</>
function JumpCard() {
  const s = useGame((q) => q.session)!, c = s.comp!, row = s.row!, prac = s.ctx.kind === 'practice', st = c.jumpStandings(), i = st.findIndex((q) => q.entry.id === row.entry.id), more = c.jumpOrder().length - row.order - 1
  return <div className="card" data-ui="jumpcard"><JumpSheet score={row.score} />{!prac && i >= 0 && <p>{c.def.team > 1 ? 'Team auf' : 'Zwischenrang'} <b>{st[i]!.rank}</b> von {st.length}. {more > 0 ? `Noch ${more} am Start.` : ''}</p>}
    <div className="row wraprow"><Btn pri id="next" on={afterJump}>{prac ? 'Nächster Sprung' : 'Weiter'}</Btn><Btn on={() => director.jump?.replay()}><Icon i="replay" />Wiederholung</Btn>{prac && <Btn ghost on={leave}>Beenden</Btn>}</div></div>
}
function TrialCard() {
  const s = useGame((q) => q.session)!, name = useGame((q) => q.save.profile.name), t = s.trial!, [st, setSt] = useState(''); if (s.ctx.kind !== 'trial') return null; const b = s.ctx.board, rv = s.ctx.rival, j = director.jump
  const share = async () => { const code = encodeChallenge({ board: b.id, name: name || 'Unbekannt', value: t.value, tape: t.tape }); try { await navigator.clipboard.writeText(code); useGame.getState().say('Code kopiert. Schick ihn weiter.') } catch { useGame.getState().set({ toast: null }); setSt(code) } }
  return <div className="card" data-ui="trialcard">{j?.score ? <JumpSheet score={j.score} /> : <div className="row between"><b style={{ fontSize: 34, fontWeight: 850 }}>{fmtValue(b, t.value)}</b><span className="mute">{b.name}</span></div>}
    <p>{t.best === null ? 'Dein erster Wert auf dieser Anlage.' : betterThan(b, t.value, t.best) ? 'Neue Bestleistung!' : `Deine Bestleistung: ${fmtValue(b, t.best)}`}{t.rank > 0 && t.best !== null ? ` Platz ${t.rank} in deiner Liste.` : ''}</p>{rv && <p>{t.rivalBeaten ? `Du schlägst ${rv.name} (${fmtValue(b, rv.value)}).` : `${rv.name} bleibt vorn: ${fmtValue(b, rv.value)}.`}</p>}
    {st.startsWith('NE1') ? <div className="field"><textarea readOnly value={st} onFocus={(e) => e.target.select()} aria-label="Code" /></div> : st && <p className="mute small">{st}</p>}
    <div className="row wraprow"><Btn pri id="next" on={againTrial}>Noch einmal</Btn>{j && <Btn on={() => j.replay()}><Icon i="replay" />Wiederholung</Btn>}<Btn on={() => void share()}>Freunde herausfordern</Btn>{online() && <Btn on={() => { setSt('Wird geprüft …'); void submitScore(b.id, t.tape).then((r) => setSt(`Weltrangliste: Platz ${r.rank}.`)).catch((e: Error) => setSt(e.message)) }}>Online werten</Btn>}<Btn ghost on={leave}>Beenden</Btn></div></div>
}

function startTip(scheme: RaceHud['scheme'], isTouch: boolean): string {
  const where = isTouch ? 'rechts' : pushKey()
  if (scheme === 'beat') return isTouch ? 'Links lenken, rechts im Takt des Rings tippen.' : `Pfeile lenken, 1 bis 4 Tempo, ${where} im Takt.`
  if (scheme === 'load') return `Halten lädt den Abstoß, Loslassen löst ihn aus (${where}).`
  return `Jeder Druck (${where}) ist ein Abstoß. Gleichmäßig bleiben, zum Beschleunigen schneller werden.`
}
/** Four steps from easy to sprint; the marker shows the effort of the current rhythm. */
function EffortBar() {
  const mark = useRef<HTMLElement>(null)
  useTick(() => { const race = director.race; if (race && mark.current) mark.current.style.left = `${Math.min(1, race.hud.effort) * 100}%` })
  return <div className="effort" aria-hidden="true"><span>Locker</span><span>Rennen</span><span>Hart</span><span>Sprint</span><b ref={mark} /></div>
}

export function RaceHudView() {
  const tips = useGame((s) => s.save.settings.tips), ses = useGame((s) => s.session)!, isT = useMemo(coarse, []), [v, setV] = useState({ rank: 0, sec: '', a: '', b: '', stage: 'intro' as RaceHud['stage'], tip: '', split: '', leg: 0 })
  const rk = useRef<HTMLElement>(null), ga = useRef<HTMLElement>(null), gb = useRef<HTMLElement>(null), tm = useRef<HTMLElement>(null), sp = useRef<HTMLElement>(null), km = useRef<HTMLElement>(null), gr = useRef<HTMLElement>(null), res = useRef<HTMLElement>(null), fat = useRef<HTMLElement>(null), dots = useRef<SVGGElement>(null), call = useRef<HTMLDivElement>(null), rest = useRef<HTMLSpanElement>(null)
  const play = director.race, path = useMemo(() => (play ? profilePath(play.course, 300, 30) : ''), [play])
  useTick(() => {
    const p = director.race; if (!p) return; const h = p.hud, r = h.me; if (!r) return; const own = !!p.setup.playerId
    txt(rk, String(h.rank)); txt(ga, Number.isFinite(h.gapA) ? fmtGap(h.gapA) : ''); txt(gb, Number.isFinite(h.gapB) ? fmtGap(h.gapB) : ''); txt(tm, fmtTime(r.finished ? (p.setup.pursuit ? r.finishTime : r.time) : p.setup.pursuit ? h.t : Math.max(0, h.t - r.spec.startAt))); txt(sp, `${h.speed.toFixed(0)} km/h`); txt(km, `noch ${fmtNum((h.total - h.dist) / 1000, h.total - h.dist < 1000 ? 2 : 1)} km`); txt(gr, `${h.grade > 0.005 ? '+' : ''}${fmtNum(h.grade * 100, 0)} %`)
    if (res.current) { res.current.style.width = `${h.reserve * 100}%`; res.current.style.background = h.reserve < 0.15 ? 'var(--hot)' : h.reserve < 0.35 ? 'var(--lead)' : 'var(--ink)' } if (fat.current) fat.current.style.width = `${h.fatigue * 35}%`; txt(rest, h.exhausted ? 'Einbruch: Tempo raus!' : h.off ? 'Neben der Spur' : h.skid > 0.3 ? 'Ski rutschen' : h.combo >= 3 ? `Takt ${h.combo}` : h.draft > 0.12 ? 'Windschatten' : '')
    if (dots.current) { const L = p.course.length, base = Math.floor(Math.max(0, r.dist) / L) * L; let s = ''; for (const q of p.race.racers) { if (q === r || q.finished || !q.started || Math.abs(q.dist - r.dist) > L / 2) continue; const d = ((q.dist - base) % L + L) % L; s += `<circle cx="${((d / L) * 300).toFixed(1)}" cy="15" r="2.6" fill="#a3b5cc"/>` } for (const o of p.others) { const d = ((o - base) % L + L) % L; s += `<circle cx="${((d / L) * 300).toFixed(1)}" cy="15" r="2.6" fill="#7db8ec"/>` } if (Number.isFinite(h.ghost)) s += `<circle cx="${((h.ghost % L) / L * 300).toFixed(1)}" cy="15" r="4" fill="none" stroke="#fff"/>`; s += `<path d="M${((Math.max(0, r.dist) % L) / L * 300).toFixed(1)} 13l-5 -9h10z" fill="#ea5455"/>`; dots.current.innerHTML = s }
    if (call.current) { const wait = h.startIn > 0 && h.stage === 'run', k = h.stage === 'count' ? String(h.count) : wait ? `Start in ${fmtTime(h.startIn, 0)}` : h.stage === 'run' && h.t < 1.1 ? 'Los!' : h.stage === 'finish' && r.finished ? `${p.setup.playerId ? 'Im Ziel: ' : ''}Platz ${r.rank}` : ''; txt(call, k) }
    const g = p.race.t < 5 ? 0 : h.split && p.race.t - h.split.at < 4.5 ? 1 : 0, split = g ? `${h.split!.label}: Rang ${h.split!.rank}, ${h.split!.gap <= 0.05 ? `${fmtNum(h.split!.gap, 1)} s` : `${fmtGap(h.split!.gap)} s`}` : ''
    const tip = !tips || !own || ses.ctx.kind === 'lesson' || h.stage !== 'run' ? '' : h.t < 9 ? startTip(h.scheme, isT) : h.tuckable && h.t < 90 ? `${isT ? 'Rechts' : pushKey()} halten: Abfahrtshocke.` : h.reserve < 0.18 ? 'Reserve fast leer. Ruhiger werden, sonst kommt der Einbruch.' : h.off ? 'Zurück in die Spur, der Tiefschnee bremst.' : ''
    if (h.section !== v.sec || h.nameA !== v.a || h.nameB !== v.b || h.stage !== v.stage || tip !== v.tip || split !== v.split || h.leg !== v.leg) setV({ rank: h.rank, sec: h.section, a: h.nameA, b: h.nameB, stage: h.stage, tip, split, leg: h.leg })
  })
  const me = play?.target, own = !!play?.setup.playerId, team = me && me.spec.legs.length > 1, solo = ses.ctx.kind === 'trial' || ses.ctx.kind === 'lesson'
  return <>
    <div className="hud" data-lesson={ses.ctx.kind === 'lesson' || undefined} data-stage={v.stage}>
      <div className="tl">{!solo && <div className="pos"><b ref={rk} /><div><p><span className="mute">{v.a && Number.isFinite(play?.hud.gapA) ? v.a : play?.hud.rank === 1 ? 'Führung' : 'Vorne'}</span><span ref={ga} /></p><p><span className="mute">{v.b || ' '}</span><span ref={gb} /></p></div></div>}{(team || !own) && me && <p className="sub">{me.athlete.first} {me.athlete.last}{team ? `, Abschnitt ${v.leg + 1}/${me.spec.legs.length}` : `, ${nationByCode(me.athlete.nation).name}`}</p>}</div>{v.split && <p className="spl">{v.split}</p>}
      <div className="prof"><svg viewBox="0 0 300 30" preserveAspectRatio="none"><path d={path} fill="#c7d6e866" /><g ref={dots} /></svg><p><span>{v.sec}</span><span ref={gr} /></p></div>
      <div className="tr"><div className="clock"><b ref={tm} /><span ref={km} /><br /><span ref={sp} /></div><PlayButtons /></div>
      <div className="call" ref={call} />
      {v.tip && <p className="tip low">{v.tip}</p>}
      {own && <div className="drive"><PushRing /><div className="pow"><p><span>Reserve</span><span ref={rest} /></p><i><u ref={res} /><s ref={fat} /></i><EffortBar /></div></div>}
      {!own && v.stage === 'run' && <div className="watchbar row"><Btn on={() => director.race?.follow(-1)}>Vorderer</Btn><Btn on={() => director.race?.follow(1)}>Hinterer</Btn><Btn pri on={endRace}>Zum Ergebnis</Btn></div>}
      {ses.phase === 'trialcard' && <TrialCard />}{own && v.stage === 'finish' && ses.phase === 'race' && <div style={{ position: 'absolute', right: 'var(--sr)', bottom: 'calc(var(--sb) + 14px)', pointerEvents: 'auto' }}><Btn pri id="next" on={endRace}>Weiter</Btn></div>}
    </div>
    {ses.ctx.kind === 'lesson' && <LessonPanel id={ses.ctx.id} />}
    {isT && own && (v.stage === 'run' || v.stage === 'count') && ses.phase === 'race' && <Pad kind="race" />}
  </>
}
export { startTrial }
