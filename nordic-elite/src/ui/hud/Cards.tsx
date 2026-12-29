import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { director } from '../../game/director.ts'
import { afterJump, againTrial, leave } from '../../game/flow.ts'
import { online, submitScore } from '../../net/client.ts'
import type { JumpScore } from '../../sim/judge.ts'
import { betterThan, encodeChallenge, fmtNum, fmtValue } from '../../sim/trial.ts'
import { useGame } from '../../state/store.ts'
import { Btn, Flag, Icon } from '../kit.tsx'

/** Result beside the athlete: the camera keeps the athlete in the part of the picture that stays free. */
export function ResultCard({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const { stage } = director, card = ref.current; if (!stage || !card) return
    const measure = () => {
      const box = card.getBoundingClientRect()
      stage.under = innerWidth < innerHeight ? { left: 0, bottom: innerHeight - box.top } : { left: box.right, bottom: 0 }
    }
    measure(); addEventListener('resize', measure)
    return () => { removeEventListener('resize', measure); stage.under = { left: 0, bottom: 0 } }
  }, [])
  return <section className="card" data-ui={id} ref={ref}>{children}</section>
}
/** Place, name and one line about it, like the insert after a jump on television. */
export const Insert = ({ place, name, nation, note }: { place: number | string; name: string; nation: string; note: string }) =>
  <header className="insert"><b>{place}</b><span><b><Flag n={nation} />{name}</b><small>{note}</small></span></header>

const timing = (t: number) => (Math.abs(t) < 0.02 ? 'perfekt' : `${fmtNum(Math.abs(t), 2)} s zu ${t > 0 ? 'früh' : 'spät'}`)
export const JumpSheet = ({ score: s }: { score: JumpScore }) => <>
  <div className="tally"><p><b>{fmtNum(s.distance)}</b> m</p><p><b>{fmtNum(s.total)}</b> Punkte</p></div>
  <div className="marks" aria-label="Haltungsnoten">{s.marks.map((m, i) => <span key={i} className={s.counted[i] ? '' : 'x'}>{fmtNum(m)}</span>)}</div>
  <dl className="sum small"><dt>Weite</dt><dd>{fmtNum(s.distancePts)}</dd>{s.stylePts > 0 && <><dt>Haltung</dt><dd>{fmtNum(s.stylePts)}</dd></>}<dt>Wind ({fmtNum(s.windAvg)} m/s {s.windAvg >= 0 ? 'Aufwind' : 'Rückenwind'})</dt><dd>{fmtNum(s.windPts)}</dd><dt>Gate</dt><dd>{fmtNum(s.gatePts)}</dd><dt>Absprung ({fmtNum(s.takeoffKmh)} km/h)</dt><dd>{timing(s.timing)}</dd><dt>Landung</dt><dd>{s.crashed ? <span className="hot">Sturz</span> : s.telemark ? 'Telemark' : 'ohne Telemark'}</dd></dl>
</>
export function JumpCard() {
  const s = useGame((q) => q.session)!, c = s.comp!, row = s.row!, st = c.jumpStandings(), i = st.findIndex((q) => q.entry.id === row.entry.id), more = c.jumpOrder().length - row.order - 1
  const rank = i < 0 ? null : st[i]!.rank, team = c.def.team > 1, waiting = more > 0 ? `, noch ${more} am Start` : ''
  return <ResultCard id="jumpcard"><Insert place={rank ?? row.entry.bib} name={`${row.athlete.first} ${row.athlete.last}`} nation={row.athlete.nation} note={rank === null ? 'Ohne Wertung' : `${team ? 'Rang des Teams' : 'Zwischenrang'}: ${rank} von ${st.length}${waiting}`} /><JumpSheet score={row.score} />
    <div className="row wraprow"><Btn pri id="next" on={afterJump}>Weiter</Btn><Btn on={() => director.jump?.replay()}><Icon i="replay" />Wiederholung</Btn></div></ResultCard>
}
export function TrialCard() {
  const s = useGame((q) => q.session)!, name = useGame((q) => q.save.profile.name), t = s.trial!, [st, setSt] = useState(''); if (s.ctx.kind !== 'trial') return null; const b = s.ctx.board, rv = s.ctx.rival, j = director.jump
  const share = async () => { const code = encodeChallenge({ board: b.id, name: name || 'Unbekannt', value: t.value, tape: t.tape }); try { await navigator.clipboard.writeText(code); useGame.getState().say('Code kopiert. Schick ihn weiter.') } catch { useGame.getState().set({ toast: null }); setSt(code) } }
  return <ResultCard id="trialcard">{j?.score ? <JumpSheet score={j.score} /> : <div className="tally"><p><b>{fmtValue(b, t.value)}</b></p><p>{b.name}</p></div>}
    <p>{t.best === null ? 'Dein erster Wert auf dieser Anlage.' : betterThan(b, t.value, t.best) ? 'Neue Bestleistung!' : `Deine Bestleistung: ${fmtValue(b, t.best)}`}{t.rank > 0 && t.best !== null ? ` Platz ${t.rank} in deiner Liste.` : ''}</p>{rv && <p>{t.rivalBeaten ? `Du schlägst ${rv.name} (${fmtValue(b, rv.value)}).` : `${rv.name} bleibt vorn: ${fmtValue(b, rv.value)}.`}</p>}
    {st.startsWith('NE1') ? <div className="field"><textarea readOnly value={st} onFocus={(e) => e.target.select()} aria-label="Code" /></div> : st && <p className="mute small">{st}</p>}
    <div className="row wraprow"><Btn pri id="next" on={againTrial}>Noch einmal</Btn>{j && <Btn on={() => j.replay()}><Icon i="replay" />Wiederholung</Btn>}<Btn on={() => void share()}>Freunde herausfordern</Btn>{online() && <Btn on={() => { setSt('Wird geprüft …'); void submitScore(b.id, t.tape).then((r) => setSt(`Weltrangliste: Platz ${r.rank}.`)).catch((e: Error) => setSt(e.message)) }}>Online werten</Btn>}<Btn ghost on={leave}>Beenden</Btn></div></ResultCard>
}
