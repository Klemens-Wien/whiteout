import { useEffect, useState } from 'react'
import { formatName, type RaceDef } from '../../data/rules.ts'
import { nationByCode } from '../../data/nations.ts'
import { director } from '../../game/director.ts'
import { leave, look, proceed, simulateStage } from '../../game/flow.ts'
import { LEVELS as CONTROL, LEVEL_NAME, levelOf, playerControl, type ControlLevel } from '../../input/levels.ts'
import { suitsReady } from '../../render/athlete/suits.ts'
import { jumpRating, xcRating } from '../../sim/athlete.ts'
import { waxFactor, type Competition, type Entry, type StageInfo, type WaxId } from '../../sim/competition.ts'
import { fmtNum } from '../../sim/trial.ts'
import { game, useGame } from '../../state/store.ts'
import { useBackdrop } from '../backdrop/Backdrop.tsx'
import { Btn, Facts, Flag, Page, Profile, SNOW, Seg, Switch, WEATHER } from '../kit.tsx'
import { LENGTHS, LEVELS } from '../select/common.tsx'
import { FormatSketch, WeatherIcon } from '../select/icons.tsx'
import { StartList } from './StartList.tsx'

const WAX: Record<WaxId, [string, string]> = { cold: ['Kaltwachs', 'unter −7°'], universal: ['Universal', '−9° bis −1°'], wet: ['Klister', 'ab −2°'] }
const degrees = (value: number) => `${value}°`.replace('-', '−')
const raceOf = (c: Competition) => c.stages.find((stage) => stage.race)?.race

/** The own starter, or the favourite when nobody plays, stands in front of the hill. */
function useStarter(c: Competition, entry: Entry) {
  const loaded = useGame((s) => s.loading === null)
  useBackdrop(null)
  useEffect(() => {
    let here = true; if (!loaded) return
    const athlete = entry.athletes[0]!, outfit = c.current?.kind === 'race' ? 'xc' : 'jump'
    void suitsReady([entry.nation]).then(() => {
      const { show } = director; if (!here || !show || !director.stage?.venue) return
      show.side = 0.5; show.tallSide = 0; show.arena(look(athlete, outfit, entry.bib, entry.role, c.def.team > 1), `brief${entry.id}${c.stage}`, 'front'); show.part = null
    })
    return () => { here = false }
  }, [c, entry, loaded])
}
export function Brief({ c }: { c: Competition }) {
  const [tab, setTab] = useState('over'), { entries, name } = c.spec, me = entries.find((e) => e.isPlayer), race = raceOf(c), shown = me ?? [...entries].sort((a, b) => a.ranking - b.ranking)[0]!
  useStarter(c, shown)
  const items: [string, string][] = [['over', 'Überblick'], ['list', 'Startliste'], ...(race ? [['wax', me ? 'Strecke und Wachs' : 'Strecke'] as [string, string]] : []), ['rules', 'Einstellungen']]
  return <Page half="l" title={name} back={leave} right={<Flag n={c.spec.venue.nation} />} behind={<Starter c={c} entry={shown} />} tabs={{ v: tab, items, set: setTab }}
    foot={<><Btn ghost on={simulateStage}>Simulieren</Btn><span className="sp" /><Btn pri id="next" on={proceed}>{me ? c.current!.label : 'Zuschauen'}</Btn></>}>
    {tab === 'over' && <Overview c={c} />}
    {tab === 'list' && <StartList c={c} />}
    {tab === 'wax' && race && <RaceBrief c={c} rd={race} />}
    {tab === 'rules' && <Rules c={c} />}
  </Page>
}
/** Name plate as on television, beside the athlete. */
function Starter({ c, entry }: { c: Competition; entry: Entry }) {
  const a = entry.athletes[0]!, team = c.def.team > 1
  return <aside className="plate"><b className="num">{entry.bib}</b><span><b>{team ? entry.name : `${a.first} ${a.last}`}</b><small><Flag n={entry.nation} />{team ? entry.athletes.map((q) => q.last).join(', ') : `Springen ${Math.round(jumpRating(a.skills))}, Langlauf ${Math.round(xcRating(a.skills))}`}</small></span></aside>
}
function partText(c: Competition, { race }: StageInfo): string {
  if (!race) return c.def.team > 1 ? `${c.def.team} Sprünge je Team` : `HS ${c.hill.spec.hs}, Gate ${c.gate + 1}`
  return race.legs ? `${race.legs[c.spec.length].length} Abschnitte` : `${fmtNum(c.distanceOf(race) / 1000, 1)} km`
}
function Overview({ c }: { c: Competition }) {
  const { venue, cond, entries } = c.spec, hill = venue.hills[c.spec.hillIndex]!, flying = hill.tag === 'Flugschanze'
  return <div className="stack">
    <div className="btitle" data-gold={flying || undefined}><FormatSketch format={c.def} /><h2>{formatName(c.def, flying)}</h2><p>{venue.name}, {venue.place}. {c.def.blurb}</p></div>
    <Weather c={c} />
    <ol className="stages">{c.stages.map((stage, i) => <li key={i} className={i === c.stage ? 'on' : ''}><b className="num">{i + 1}</b><span>{stage.label}</span><small>{partText(c, stage)}</small></li>)}</ol>
    <Facts list={[[hill.tag, `HS ${hill.hs}`], ['K-Punkt', `${hill.k} m`], [c.def.team > 1 ? 'Teams' : 'Starter', entries.length], ['Schnee', SNOW[cond.snow]]]} />
  </div>
}
function Weather({ c }: { c: Competition }) {
  const { weather, tempC, wind } = c.spec.cond, up = wind.mean >= 0
  return <dl className="sky"><div><dt>Wetter</dt><dd><WeatherIcon id={weather} />{WEATHER[weather]}</dd></div><div><dt>Luft</dt><dd>{degrees(tempC)}</dd></div>
    <div data-good={up || undefined}><dt>{up ? 'Aufwind' : 'Rückenwind'}</dt><dd><i className="arrow" style={{ '--turn': up ? '0deg' : '180deg' } as never} />{fmtNum(Math.abs(wind.mean))} m/s</dd></div></dl>
}
function RaceBrief({ c, rd }: { c: Competition; rd: RaceDef }) {
  const k = c.spec.cond, me = c.spec.entries.find((e) => e.isPlayer), bump = useGame((q) => q.bump), course = c.courseOf(rd), km = c.distanceOf(rd) / 1000, laps = rd.legs ? rd.legs[c.spec.length].length : c.lapsOf(rd)
  return <section className="stack"><div><Profile c={course} /><p className="small row between"><span>{course.spec.name}, {fmtNum(course.length / 1000, 2)} km pro Runde</span><span className="mute">{Math.round(course.climb)} Höhenmeter</span></p></div>
    <Facts list={[['Distanz', `${fmtNum(km, 1)} km`], [rd.legs ? 'Wechsel' : 'Runden', rd.legs ? laps - 1 : laps], ...(c.def.jumps ? [['1 Punkt', c.def.compact ? 'fest' : c.def.first === 'race' ? '4 s' : `${fmtNum(c.def.secPerPoint * c.scale, 2)} s`] as [string, string]] : [])]} />
    {me && <div className="stack" style={{ gap: 6 }}><Seg label={`Wachs für ${degrees(k.tempC)} und ${SNOW[k.snow] === 'Neuschnee' ? 'Neuschnee' : `${SNOW[k.snow]}en Schnee`}`} v={c.wax[me.id]!} set={(w) => { c.wax[me.id] = w; bump() }} items={(Object.keys(WAX) as WaxId[]).map((w) => [w, `${WAX[w][0]} (${WAX[w][1]})`] as const)} /><p className="small mute">Gleitreibung {fmtNum((waxFactor(c.wax[me.id]!, k) - 1) * 100, 1)} % gegenüber unbehandelt.</p></div>}
    {c.scale < 0.99 && c.def.id !== 'elimination' && <p className="small mute">Kurze Distanz: Zeitabstände und Kraftreserve sind im gleichen Verhältnis verkürzt.</p>}
  </section>
}
const nameOf = <T,>(list: [T, string][], value: T, other: string) => list.find(([id]) => id === value)?.[1] ?? other
/** Opponents and distance are fixed with the start list. How the player controls can still change here. */
function Rules({ c }: { c: Competition }) {
  const settings = useGame((s) => s.save.settings), setting = useGame((s) => s.setting), host = nationByCode(c.spec.venue.nation).name
  const control = (level: ControlLevel) => { setting(CONTROL[level]); c.spec.assist = playerControl(game().save.settings) }
  return <div className="stack">
    <Facts list={[['Gegner', nameOf(LEVELS, settings.level, 'Eigene Stufe')], ['Distanz', nameOf(LENGTHS, c.spec.length, '')], ['Gastgeber', host]]} />
    <Seg label="Steuerung" v={levelOf(settings) ?? ''} set={(level) => level && control(level)} items={(Object.keys(LEVEL_NAME) as ControlLevel[]).map((id) => [id, LEVEL_NAME[id]] as const)} />
    <p className="mute small">Einfach übernimmt Abstoß, Landung und Hocke. Profi lässt jede Hilfe weg.</p>
    <Switch label="Hinweise im Wettkampf" v={settings.tips} set={(tips) => setting({ tips })} />
  </div>
}
