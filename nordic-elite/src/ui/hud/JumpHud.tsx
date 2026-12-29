import { useMemo, useRef, useState } from 'react'
import { director } from '../../game/director.ts'
import { endWatch } from '../../game/flow.ts'
import type { JumpHud, JumpPlay } from '../../game/JumpPlay.ts'
import type { Athlete } from '../../sim/athlete.ts'
import { fmtNum } from '../../sim/trial.ts'
import { useGame, type Session } from '../../state/store.ts'
import { Btn, Flag, useTick } from '../kit.tsx'
import { KeyDock } from '../pad/KeyDock.tsx'
import { Pad, coarse } from '../Touch.tsx'
import { LessonPanel } from '../Tutorial.tsx'
import { AthleteRing } from './AthleteRing.tsx'
import { Insert, JumpCard, JumpSheet, ResultCard, TrialCard } from './Cards.tsx'
import { JumpDrillCard } from './DrillCards.tsx'
import { HillStrip } from './HillStrip.tsx'
import { PlayButtons, Readout, pushKey, useCall, write } from './shared.tsx'

/** Whose jump is on screen. */
function jumperOf(ses: Session): { athlete: Athlete; bib: number | string } | null {
  const { comp, row, drill } = ses; if (drill) return { athlete: drill.athlete, bib: `Nr. ${drill.round}` }
  if (!comp) return null
  if (ses.phase === 'watch') return row && { athlete: row.athlete, bib: row.entry.bib }
  const next = comp.current?.kind === 'jump' ? comp.jumpOrder()[ses.order] : undefined
  if (next) return { athlete: next.athlete, bib: next.entry.bib }
  const entry = row?.entry ?? comp.spec.entries[0]!
  return { athlete: row?.athlete ?? entry.athletes[0]!, bib: entry.bib }
}
const down = (h: JumpHud) => h.phase === 'outrun' || h.phase === 'done'

/** Speed in the in-run, distance from the edge on; wind with its direction below. */
function Figures() {
  const value = useRef<HTMLElement>(null), unit = useRef<HTMLElement>(null), wind = useRef<HTMLSpanElement>(null), arrow = useRef<SVGGElement>(null), sock = useRef<SVGSVGElement>(null)
  useTick(() => {
    const h = director.jump?.hud; if (!h) return
    const flown = h.phase === 'flight' || down(h)
    write(value, flown ? fmtNum(h.dist, 1) : fmtNum(h.speed, 1)); write(unit, flown ? 'm' : 'km/h'); write(wind, `${fmtNum(Math.abs(h.wind), 1)} m/s`)
    const tone = h.wind > 0.15 ? 'good' : h.wind < -0.15 ? 'bad' : 'even'; if (sock.current && sock.current.dataset.tone !== tone) sock.current.dataset.tone = tone
    if (arrow.current) arrow.current.style.transform = `rotate(${Math.atan2(h.cross, -h.wind) * 57.3}deg)`
  })
  return <Readout value={value} unit={unit}><svg ref={sock} className="windarrow" viewBox="0 0 24 24" aria-label="Wind"><g ref={arrow}><path d="M12 21V4M6 10l6-6 6 6" /></g></svg><span ref={wind} /></Readout>
}

function callOf(play: JumpPlay, isTouch: boolean): [big: string, small: string] {
  const h = play.hud, ai = play.setup.control === 'ai'
  if (h.stage === 'replay') return ['Wiederholung', '']
  if (h.coached) return h.stage === 'ready' ? ['Bereit', `${isTouch ? 'Rechts tippen' : pushKey()}: Der Trainer beginnt`] : ['Gleich du', '']
  if (h.stage === 'run' && h.t - h.handed < 0.6) return ['Jetzt!', '']
  if (h.stage !== 'ready' || ai) return ['', '']
  if (h.light !== 2) return ['', 'Warte auf Grün']
  const start = isTouch ? (h.release ? 'Rechts drücken und halten' : 'Rechts tippen') : `${pushKey()}${h.release ? ' halten' : ''}: Abfahrt`
  return [String(Math.ceil(h.clock)), start]
}
function tipOf(play: JumpPlay, isTouch: boolean): string {
  const h = play.hud
  if (h.stage !== 'run' || play.setup.control === 'ai' || h.coached) return ''
  if (h.phase === 'inrun' && h.eta > 1.6) return h.release && !h.down ? 'Gedrückt halten: tiefe Hocke, mehr Tempo.' : 'Leuchtet ein Bogen, lenke sanft dorthin.'
  if (h.phase === 'inrun') return `${h.release ? 'Loslassen' : 'Drücken'}, wenn sich der Ring schließt.`
  if (h.phase === 'flight' && h.ttg > 1.5) return 'Ruhig bleiben. Etwas Vorlage trägt weiter.'
  if (h.phase === 'flight' && h.mode === 'none') return `${isTouch ? '' : `${pushKey()}: `}Telemark, wenn sich der Ring schließt.`
  return h.phase === 'outrun' ? 'Gleichgewicht halten bis zum Auslauf.' : ''
}

export function JumpHudView() {
  const ses = useGame((s) => s.session)!, tips = useGame((s) => s.save.settings.tips), scheme = useGame((s) => s.save.settings.scheme), isTouch = useMemo(coarse, [])
  const [stage, setStage] = useState<JumpHud['stage']>('intro'), [tip, setTip] = useState(''), call = useCall()
  const play = director.jump, jumper = jumperOf(ses), hill = play?.setup.env.hill, beat = play?.setup.beat ?? 0, lesson = ses.ctx.kind === 'lesson', card = ses.phase === 'card' || ses.phase === 'trialcard'
  useTick(() => {
    const p = director.jump; if (!p) return
    if (p.hud.stage !== stage) setStage(p.hud.stage)
    call.show(...callOf(p, isTouch))
    const next = tips && !lesson ? tipOf(p, isTouch) : ''; if (next !== tip) setTip(next)
  })
  const active = ses.phase === 'jump' && stage !== 'landed'
  return <>
    <AthleteRing />
    <div className="hud" data-scene="jump" data-lesson={lesson || undefined} data-stage={stage} data-card={card || undefined}>
      <div className="tl">{jumper && <div className="name"><span className="no">{jumper.bib}</span><Flag n={jumper.athlete.nation} /><span>{jumper.athlete.first[0]}. {jumper.athlete.last}</span></div>}
        {hill && <p className="sub">{hill.spec.name}<br />Gate {play!.setup.env.gate + 1}{beat > 0 ? `, ${ses.drill ? 'Bestweite' : 'Führung ab'} ${fmtNum(beat)} m` : ''}</p>}</div>
      <div className="tr"><Figures /><PlayButtons /></div>
      {hill && !card && <HillStrip hill={hill} beat={beat} />}
      <div className="mid"><div className="call" ref={call.ref} />{tip && <p className="tip">{tip}</p>}</div>
      {ses.phase === 'card' && stage !== 'replay' && (ses.drill ? <JumpDrillCard drill={ses.drill} /> : <JumpCard />)}{ses.phase === 'trialcard' && stage !== 'replay' && <TrialCard />}
      {ses.phase === 'watch' && stage === 'landed' && <ResultCard id="watchcard"><Insert place={ses.row!.entry.bib} name={`${ses.row!.athlete.first} ${ses.row!.athlete.last}`} nation={ses.row!.athlete.nation} note={hill?.spec.name ?? ''} /><JumpSheet score={ses.row!.score} /><div className="row"><Btn pri on={endWatch}>Zurück zum Ergebnis</Btn></div></ResultCard>}
      {active && !isTouch && <KeyDock scene="jump" scheme={scheme} />}
    </div>
    {ses.ctx.kind === 'lesson' && stage !== 'replay' && <LessonPanel id={ses.ctx.id} />}
    {active && isTouch && <Pad scene="jump" />}
  </>
}
