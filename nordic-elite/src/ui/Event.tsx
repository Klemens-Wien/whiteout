import { useMemo } from 'react'
import { finishSession, leave, myResult, proceed, simulateStage, watch, watchRace } from '../game/flow.ts'
import type { Competition, Standing } from '../sim/competition.ts'
import { fmtGap, fmtNum, fmtTime } from '../sim/trial.ts'
import { useGame } from '../state/store.ts'
import { useBackdrop } from './backdrop/Backdrop.tsx'
import { Brief } from './event/Brief.tsx'
import { Btn, Page, Rows, Scroll, type RowData } from './kit.tsx'

export const nextLabel = (c: Competition) => (c.done ? 'Zur Siegerehrung' : `Weiter: ${c.current!.label}`)
const teamNames = (s: Standing) => (s.entry.athletes.length > 1 ? s.entry.athletes.map((a) => a.last).join(', ') : undefined)

export function EventScreen() {
  const s = useGame((q) => q.session)!; useGame((q) => q.v); const c = s.comp!
  return s.phase === 'brief' ? <Brief c={c} /> : s.phase === 'podium' ? <Podium c={c} /> : <Board c={c} race={s.phase === 'raceboard'} />
}
function rowsOf(c: Competition, list: Standing[], race: boolean): RowData[] {
  const adv = race && !c.done ? c.races.at(-1) && c.stages[c.stage - 1]?.race?.advance : undefined, raceFirst = c.def.first === 'race', jumped = c.jumps.length > 0
  return list.map((s) => {
    const pure = !c.races.length && !c.stages.some((q) => q.race), j = c.jumps.filter((q) => q.entry.id === s.entry.id).at(-1), d = j && c.def.team === 1 ? `${fmtNum(j.score.distance)} m` : teamNames(s)
    const v = race ? (s.note ? s.note : raceFirst ? (s.rank === 1 ? fmtTime(s.raceTime) : fmtGap(s.gap)) : s.rank === 1 ? fmtTime(s.finish) : fmtGap(s.gap)) : fmtNum(s.points)
    const v2 = race ? (raceFirst ? undefined : `Sprung ${s.jumpRank}.`) : pure ? (s.rank === 1 ? '' : `−${fmtNum(s.gap)}`) : raceFirst && jumped ? (s.rank === 1 ? '' : `−${fmtNum(s.gap)}`) : s.rank === 1 || raceFirst ? '' : fmtGap(s.gap)
    return { key: s.entry.id, pl: s.rank, nation: s.entry.nation, name: s.entry.name, sub: d, v, v2, me: s.entry.isPlayer, top: s.rank <= 3, medal: c.done ? s.rank : undefined, cut: adv === s.rank || pure && !c.done && c.def.cut === s.rank, on: !race && j && c.def.team === 1 && !s.entry.isPlayer ? () => watch(j) : undefined }
  })
}
function Board({ c, race }: { c: Competition; race: boolean }) {
  const list = useMemo(() => (race ? c.raceStandings() : c.def.first === 'race' && c.races.length ? c.raceStandings() : c.jumpStandings()), [c, race, c.stage]), prev = c.stages[c.stage - 1], me = list.find((s) => s.entry.isPlayer), out = c.current?.race && !c.raceField().some((f) => f.entry.isPlayer)
  return <Page art={`place:${c.spec.venue.id}`} title={prev ? prev.label : c.spec.name} back={leave} right={me && <span className="mute small">Du: Platz {me.rank}</span>} foot={<>{!c.done && <Btn ghost on={simulateStage}>Simulieren</Btn>}{out && <Btn on={watchRace}>Rennen ansehen</Btn>}<span className="sp" /><Btn pri id="next" on={out ? simulateStage : proceed}>{nextLabel(c)}</Btn></>}>
    {!race && c.def.team === 1 && <p className="mute small" style={{ paddingBottom: 8 }}>{c.def.cut && !c.done ? `Die besten ${c.def.cut} springen noch einmal. ` : c.def.first === 'jump' && !c.def.cut ? 'Der Abstand ist der Rückstand beim Start der Verfolgung. ' : ''}Tippe einen Athleten an, um den Sprung zu sehen.</p>}
    <Scroll><Rows list={rowsOf(c, list, race)} /></Scroll>
  </Page>
}
function Podium({ c }: { c: Competition }) {
  const me = myResult(c), won = c.final[0]!; useBackdrop(null)
  return <Page half="l" title={me && me.rank <= 3 ? ['Sieg!', 'Platz zwei!', 'Platz drei!'][me.rank - 1]! : 'Siegerehrung'} back={finishSession} foot={<><span className="sp" /><Btn pri id="next" on={finishSession}>Weiter</Btn></>}>
    <div className="stack"><p>{won.entry.name} gewinnt {c.spec.name}{Number.isFinite(c.final[1]?.gap) ? `, ${fmtNum(c.final[1]!.gap)} ${c.stages.at(-1)!.kind === 'jump' ? 'Punkte' : 'Sekunden'} vor ${c.final[1]!.entry.name}` : ''}.{me && me.rank > 3 ? ` Du wirst ${me.rank}.` : ''}</p><Scroll><Rows list={rowsOf(c, c.final, c.stages.at(-1)!.kind === 'race')} /></Scroll></div>
  </Page>
}
