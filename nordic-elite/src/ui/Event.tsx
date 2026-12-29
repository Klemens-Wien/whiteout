import { useMemo } from 'react'
import type { RaceDef } from '../data/rules.ts'
import { finishSession, leave, myResult, proceed, simulateStage, watch, watchRace } from '../game/flow.ts'
import type { Competition, Standing, WaxId } from '../sim/competition.ts'
import { waxFactor } from '../sim/competition.ts'
import { fmtGap, fmtNum, fmtTime } from '../sim/trial.ts'
import { useGame } from '../state/store.ts'
import { Btn, Facts, Flag, Page, Profile, Rows, SNOW, Scroll, Seg, WEATHER, type RowData } from './kit.tsx'

const WAX: Record<WaxId, [string, string]> = { cold: ['Kaltwachs', 'unter −7°'], universal: ['Universal', '−9° bis −1°'], wet: ['Klister', 'ab −2°'] }
export const nextLabel = (c: Competition) => (c.done ? 'Zur Siegerehrung' : `Weiter: ${c.current!.label}`)
const teamNames = (s: Standing) => (s.entry.athletes.length > 1 ? s.entry.athletes.map((a) => a.last).join(', ') : undefined)

export function EventScreen() {
  const s = useGame((q) => q.session)!; useGame((q) => q.v); const c = s.comp!
  return s.phase === 'brief' ? <Brief c={c} /> : s.phase === 'podium' ? <Podium c={c} /> : <Board c={c} race={s.phase === 'raceboard'} />
}
function Brief({ c }: { c: Competition }) {
  const v = c.spec.venue, k = c.spec.cond, h = c.hill.spec, me = c.spec.entries.find((e) => e.isPlayer), rd = c.stages.find((q) => q.race)?.race
  return <Page half="l" title={c.spec.name} back={leave} right={<Flag n={v.nation} />} foot={<><Btn ghost on={simulateStage}>Simulieren</Btn><span className="sp" /><Btn pri id="next" on={proceed}>{me ? c.current!.label : 'Zuschauen'}</Btn></>}>
    <div className="cols">
      <section className="stack"><p>{v.name}, {v.place}. {c.def.blurb}</p>
        <Facts list={[['Wetter', WEATHER[k.weather]], ['Luft', `${k.tempC}°`.replace('-', '−')], [k.wind.mean >= 0 ? 'Aufwind' : 'Rückenwind', `${fmtNum(Math.abs(k.wind.mean))} m/s`], ['Schnee', SNOW[k.snow]]]} />
        <Facts list={[[h.name, `K${h.k}`], ['Hillsize', `${h.hs} m`], ['Gate', c.gate + 1], ['Starter', c.spec.entries.length]]} />
        <ol className="stack" style={{ gap: 2 }}>{c.stages.map((q, i) => <li key={i} className="row between" style={{ minHeight: 40, borderBottom: '1px solid var(--line)' }}><b>{i + 1}. {q.label}</b><span className="mute small">{q.race ? (q.race.legs ? `${q.race.legs[c.spec.length].length} Abschnitte` : `${fmtNum(c.distanceOf(q.race) / 1000, 1)} km`) : `${c.def.team > 1 ? `${c.def.team} pro Team` : 'ein Durchgang'}`}</span></li>)}</ol>
      </section>
      {rd && <RaceBrief c={c} rd={rd} />}
    </div>
  </Page>
}
function RaceBrief({ c, rd }: { c: Competition; rd: RaceDef }) {
  const k = c.spec.cond, me = c.spec.entries.find((e) => e.isPlayer), bump = useGame((q) => q.bump), course = c.courseOf(rd), km = c.distanceOf(rd) / 1000, laps = rd.legs ? rd.legs[c.spec.length].length : c.lapsOf(rd)
  return <section className="stack"><div><Profile c={course} /><p className="small row between"><span>{course.spec.name}, {fmtNum(course.length / 1000, 2)} km pro Runde</span><span className="mute">{Math.round(course.climb)} Höhenmeter</span></p></div>
    <Facts list={[['Distanz', `${fmtNum(km, 1)} km`], [rd.legs ? 'Wechsel' : 'Runden', rd.legs ? laps - 1 : laps], ...(c.def.jumps ? [['1 Punkt', c.def.compact ? 'fest' : c.def.first === 'race' ? '4 s' : `${fmtNum(c.def.secPerPoint * c.scale, 2)} s`] as [string, string]] : [])]} />
    {me && <div className="stack" style={{ gap: 6 }}><Seg label={`Wachs für ${k.tempC}° und ${SNOW[k.snow] === 'Neuschnee' ? 'Neuschnee' : `${SNOW[k.snow]}en Schnee`}`.replace('-', '−')} v={c.wax[me.id]!} set={(w) => { c.wax[me.id] = w; bump() }} items={(Object.keys(WAX) as WaxId[]).map((w) => [w, `${WAX[w][0]} (${WAX[w][1]})`] as const)} /><p className="small mute">Gleitreibung {fmtNum((waxFactor(c.wax[me.id]!, k) - 1) * 100, 1)} % gegenüber unbehandelt.</p></div>}
    {c.scale < 0.99 && c.def.id !== 'elimination' && <p className="small mute">Kurze Distanz: Zeitabstände und Kraftreserve sind im gleichen Verhältnis verkürzt.</p>}
  </section>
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
  return <Page title={prev ? prev.label : c.spec.name} back={leave} right={me && <span className="mute small">Du: Platz {me.rank}</span>} foot={<>{!c.done && <Btn ghost on={simulateStage}>Simulieren</Btn>}{out && <Btn on={watchRace}>Rennen ansehen</Btn>}<span className="sp" /><Btn pri id="next" on={out ? simulateStage : proceed}>{nextLabel(c)}</Btn></>}>
    {!race && c.def.team === 1 && <p className="mute small" style={{ paddingBottom: 8 }}>{c.def.cut && !c.done ? `Die besten ${c.def.cut} springen noch einmal. ` : c.def.first === 'jump' && !c.def.cut ? 'Der Abstand ist der Rückstand beim Start der Verfolgung. ' : ''}Tippe einen Athleten an, um den Sprung zu sehen.</p>}
    <Scroll><Rows list={rowsOf(c, list, race)} /></Scroll>
  </Page>
}
function Podium({ c }: { c: Competition }) {
  const me = myResult(c), won = c.final[0]!
  return <Page half="l" title={me && me.rank <= 3 ? ['Sieg!', 'Platz zwei!', 'Platz drei!'][me.rank - 1]! : 'Siegerehrung'} back={finishSession} foot={<><span className="sp" /><Btn pri id="next" on={finishSession}>Weiter</Btn></>}>
    <div className="stack"><p>{won.entry.name} gewinnt {c.spec.name}{Number.isFinite(c.final[1]?.gap) ? `, ${fmtNum(c.final[1]!.gap)} ${c.stages.at(-1)!.kind === 'jump' ? 'Punkte' : 'Sekunden'} vor ${c.final[1]!.entry.name}` : ''}.{me && me.rank > 3 ? ` Du wirst ${me.rank}.` : ''}</p><Scroll><Rows list={rowsOf(c, c.final, c.stages.at(-1)!.kind === 'race')} /></Scroll></div>
  </Page>
}
