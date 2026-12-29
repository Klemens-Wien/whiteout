import { useState, type ReactNode } from 'react'
import { director } from '../../game/director.ts'
import { leave } from '../../game/flow.ts'
import { nextDrillJump, nextSection, planRace, runDrill } from '../../game/training.ts'
import { WHOLE_LOOP, loopFor, spanOf } from '../../sim/drill.ts'
import { fmtNum, fmtTime } from '../../sim/trial.ts'
import { useGame, type Drill, type DrillRun } from '../../state/store.ts'
import { Btn, Facts, Icon } from '../kit.tsx'
import { hint, verdicts } from '../training/advice.ts'
import { JumpSettings } from '../training/JumpPlanForm.tsx'
import { LossBars } from '../training/LossBars.tsx'
import { RaceSettings } from '../training/RacePlanForm.tsx'

/** Evaluation on the left, the next attempt on the right. In portrait the settings open on request. */
function Split({ result, settings, buttons }: { result: ReactNode; settings: ReactNode; buttons: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <div className="drill" data-open={open || undefined}><section className="dcard" data-ui="drillresult">{result}</section>
    <section className="dcard next"><div className="dset">{settings}</div><div className="row wraprow"><button type="button" className="btn ghost dopen" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Auswertung' : 'Ändern'}</button>{buttons}</div></section></div>
}
const COVERED = { full: 0, table: 0, air: 2, landing: 3 }

export function JumpDrillCard({ drill }: { drill: Drill }) {
  const plan = useGame((s) => s.save.training.jump), { score, review } = drill.jump!, last = drill.log.at(-1)!
  const list = verdicts(review, score), tip = hint(list, score), shown = list.slice(COVERED[last.focus]), same = drill.log.filter((n) => n.venue === last.venue && n.hill === last.hill)
  const longest = Math.max(...same.filter((n) => !n.crashed).map((n) => n.distance), 0)
  return <Split result={<><header className="row between"><p className="dbig">{fmtNum(score.distance)} m{score.crashed && <small className="hot">Sturz</small>}</p><p className="dside"><b>{fmtNum(score.total)}</b> Punkte<br />Fehlerfrei: <b>{fmtNum(review.ideal)} m</b></p></header>
    <LossBars list={shown} />{tip && <p className="dtip">{tip}</p>}
    <div className="marks" aria-label="Haltungsnoten">{score.marks.map((m, i) => <span key={i} className={score.counted[i] ? '' : 'x'}>{fmtNum(m)}</span>)}</div>
    {same.length > 1 && <ol className="dlog" aria-label="Sprünge dieser Einheit">{same.slice(-8).map((n, i) => <li key={same.length - i} data-top={n.distance === longest && !n.crashed ? true : undefined}>{fmtNum(n.distance)}</li>)}</ol>}</>}
    settings={<><h2>Nächster Sprung</h2><JumpSettings plan={plan} /></>}
    buttons={<><Btn on={() => director.jump?.replay()}><Icon i="replay" />Ansehen</Btn>{plan.gusts !== 'none' && <Btn on={() => nextDrillJump(true)}>Gleicher Wind</Btn>}<Btn ghost on={leave}>Beenden</Btn><Btn pri id="next" on={() => nextDrillJump()}>Nächster Sprung</Btn></>} />
}

const signed = (t: number) => `${t < 0 ? '−' : '+'}${fmtNum(Math.abs(t), 2)}`
/** Times of the three thirds beside those of the best run. */
function Thirds({ run }: { run: DrillRun }) {
  const legs = (splits: number[]) => splits.map((t, i) => t - (splits[i - 1] ?? 0)), own = legs(run.splits), best = run.best && legs(run.best.splits)
  return <table className="ctable num"><thead><tr><th>Drittel</th><th>Zeit</th>{best && <th>Zur Bestzeit</th>}</tr></thead><tbody>{own.map((t, i) => <tr key={i}><td>{i + 1}</td><td>{fmtTime(t)}</td>{best && <td>{signed(t - best[i]!)} s</td>}</tr>)}</tbody></table>
}
function verdict(run: DrillRun, alone: boolean): string {
  if (!run.best) return run.time <= run.par ? 'Erste Zeit, schneller als der Computer.' : 'Erste Zeit auf diesem Abschnitt.'
  const gap = run.time - run.best.time
  if (Math.abs(gap) < 0.005) return 'Genau deine Bestzeit.'
  return gap < 0 ? `${alone ? 'Neue Bestzeit' : 'Schneller als deine Bestzeit allein'}: ${fmtNum(-gap, 2)} s schneller.` : `${fmtNum(gap, 2)} s hinter deiner Bestzeit.`
}
export function RaceDrillCard({ drill }: { drill: Drill }) {
  const plan = useGame((s) => s.save.training.race), run = drill.run!, course = loopFor(plan), parts = course.spec.sections, beats = run.pushes > 4
  return <Split result={<><header className="row between"><p className="dbig">{fmtTime(run.time, 2)}</p><p className="dside">{run.name}<br />Computer: <b>{fmtTime(run.par)}</b></p></header>
    <p className="dtip">{verdict(run, plan.rival !== 'pacer')}</p><Thirds run={run} />
    <Facts list={[['Schnitt', `${fmtNum(run.mean)} km/h`], ['Spitze', `${fmtNum(run.top)} km/h`], ['Ausdauer', `${Math.round(run.left * 100)} %`], ...(beats ? [['Im Takt', `${Math.round((run.perfect / run.pushes) * 100)} %`] as [string, string]] : [])]} /></>}
    settings={<><h2>Nächster Lauf</h2><div className="field"><label htmlFor="part">Abschnitt</label><select id="part" value={plan.section} onChange={(e) => planRace({ section: Number(e.target.value) })}><option value={WHOLE_LOOP}>Ganze Runde</option>{parts.map((p, i) => <option key={p.name} value={i}>{spanOf(course, i).name}</option>)}</select></div><RaceSettings plan={plan} /></>}
    buttons={<><Btn on={nextSection}>Nächster Abschnitt</Btn><Btn ghost on={leave}>Beenden</Btn><Btn pri id="next" on={runDrill}>Los</Btn></>} />
}
