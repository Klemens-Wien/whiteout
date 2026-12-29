import { useMemo, useRef, useState } from 'react'
import { nationByCode } from '../../data/nations.ts'
import { director } from '../../game/director.ts'
import { endRace } from '../../game/flow.ts'
import type { RaceHud, RacePlay } from '../../game/RacePlay.ts'
import { fmtGap, fmtNum, fmtTime } from '../../sim/trial.ts'
import { useGame, type Drill } from '../../state/store.ts'
import { bestRun, runKey } from '../../game/training.ts'
import { Btn, useTick } from '../kit.tsx'
import { raceNote } from '../pad/cue.ts'
import { Glyph } from '../pad/glyphs.tsx'
import { KeyDock } from '../pad/KeyDock.tsx'
import { Pad, coarse } from '../Touch.tsx'
import { LessonPanel } from '../Tutorial.tsx'
import { TrialCard } from './Cards.tsx'
import { CourseStrip } from './CourseStrip.tsx'
import { RaceDrillCard } from './DrillCards.tsx'
import { PlayButtons, Readout, pushKey, useCall, write } from './shared.tsx'
import { Standings } from './Standings.tsx'

function ownTime(play: RacePlay): number {
  const h = play.hud, r = h.me!, pursuit = play.setup.pursuit
  if (r.finished) return pursuit ? r.finishTime : r.time
  return pursuit ? h.t : Math.max(0, h.t - r.spec.startAt)
}
function Figures() {
  const value = useRef<HTMLElement>(null), unit = useRef<HTMLElement>(null), left = useRef<HTMLSpanElement>(null), time = useRef<HTMLElement>(null)
  useTick(() => {
    const play = director.race, h = play?.hud; if (!play || !h?.me) return
    const rest = h.total - h.dist
    write(value, fmtNum(h.speed, 1)); write(unit, 'km/h'); write(left, `noch ${fmtNum(rest / 1000, rest < 1000 ? 2 : 1)} km`); write(time, fmtTime(ownTime(play)))
  })
  return <Readout value={value} unit={unit}><span ref={left} /><b ref={time} /></Readout>
}

const LOW = 0.15, SCARCE = 0.35
/** Energy reserve with the lost part of a hard race. */
function Stamina() {
  const bar = useRef<HTMLElement>(null), lost = useRef<HTMLElement>(null), share = useRef<HTMLSpanElement>(null), root = useRef<HTMLDivElement>(null)
  useTick(() => {
    const play = director.race; if (!play || !root.current) return
    const h = play.hud, level = h.reserve < LOW ? 'low' : h.reserve < SCARCE ? 'scarce' : 'full'
    bar.current!.style.width = `${h.reserve * 100}%`; lost.current!.style.width = `${h.fatigue * 35}%`; write(share, `${Math.round(h.reserve * 100)} %`)
    if (root.current.dataset.level !== level) root.current.dataset.level = level
  })
  return <div className="stam" ref={root}><Glyph name="heart" /><div><p><span>Ausdauer</span><b ref={share} /></p><i><u ref={bar} /><s ref={lost} /></i></div></div>
}

/** One line about the last pole plant or the state of the skier. */
function Note() {
  const ref = useRef<HTMLParagraphElement>(null)
  useTick(() => {
    const play = director.race; if (!play || !ref.current) return
    const { text, tone } = play.hud.stage === 'run' && play.setup.playerId ? raceNote(play) : { text: '', tone: 'neutral' }
    write(ref, text); if (ref.current.dataset.tone !== tone) ref.current.dataset.tone = tone
  })
  return <p className="note" ref={ref} />
}

function callOf(play: RacePlay): string {
  const h = play.hud, r = h.me!
  if (h.stage === 'count') return String(h.count)
  if (h.stage === 'finish' && play.setup.part) return fmtTime(r.time)
  if (h.stage === 'finish' && r.finished) return `${play.setup.playerId ? 'Im Ziel: ' : ''}Platz ${r.rank}`
  if (h.stage !== 'run') return ''
  return h.startIn > 0 ? `Start in ${fmtTime(h.startIn, 0)}` : h.t < 1.1 ? 'Los!' : ''
}
const START_TIP: Record<RaceHud['scheme'], [touch: string, keys: string]> = {
  poles: ['Tippen, sobald sich der Ring schließt.', 'Leertaste, sobald sich der Ring schließt.'],
  beat: ['Links lenken, rechts im Takt des Rings tippen.', 'Pfeile lenken, 1 bis 4 Tempo, Leertaste im Takt.'],
  stroke: ['Jeder Druck ist ein Abstoß. Gleichmäßig bleiben, zum Beschleunigen schneller werden.', 'Jeder Druck ist ein Abstoß. Gleichmäßig bleiben, zum Beschleunigen schneller werden.'],
  load: ['Halten lädt den Abstoß, Loslassen löst ihn aus.', 'Halten lädt den Abstoß, Loslassen löst ihn aus.'],
}
function tipOf(play: RacePlay, isTouch: boolean): string {
  const h = play.hud, poles = h.scheme === 'poles'
  if (h.stage !== 'run') return ''
  if (h.t < 9) return START_TIP[h.scheme][isTouch ? 0 : 1]
  if (h.tuckable && !play.input.tuck && h.t < 120) return poles ? 'Bergab: Beschleunigen wird zur Hocke.' : `${isTouch ? 'Rechts' : pushKey()} halten: Abfahrtshocke.`
  if (poles && Math.abs(h.bend) > 0.5 && !h.edge && h.t < 150) return 'Enge Kurve: Taste Kurve halten.'
  if (h.reserve < 0.18) return 'Ausdauer fast leer, nimm Tempo raus.'
  return h.off ? 'Zurück in die Spur, der Tiefschnee bremst.' : ''
}
function splitOf(play: RacePlay): string {
  const { split } = play.hud, t = play.race.t
  if (!split || t < 5 || t - split.at > 4.5) return ''
  return `${split.label}: Rang ${split.rank}, ${split.gap <= 0.05 ? fmtNum(split.gap, 1) : fmtGap(split.gap)} s`
}

/** Training: gap to the own best run at a third and two thirds of the way. */
function drillSplit(play: RacePlay, drill: Drill): string {
  const { split } = play.hud, n = (play.me?.splits.length ?? 0) - 1; if (!split || n < 0 || play.race.t - split.at > 3) return ''
  const best = bestRun(runKey(useGame.getState().save.training.race, drill.athlete.id)); if (!best) return ''
  const gap = play.me!.splits[n]! - best.splits[n]!
  return `${gap < 0 ? '−' : '+'}${fmtNum(Math.abs(gap), 1)} s auf deine Bestzeit`
}

/** Name line for relays and spectators. */
function Runner({ leg }: { leg: number }) {
  const me = director.race?.target; if (!me) return null
  const legs = me.spec.legs.length
  return <p className="sub">{me.athlete.first} {me.athlete.last}, {legs > 1 ? `Abschnitt ${leg + 1}/${legs}` : nationByCode(me.athlete.nation).name}</p>
}

export function RaceHudView() {
  const ses = useGame((s) => s.session)!, tips = useGame((s) => s.save.settings.tips), isTouch = useMemo(coarse, []), call = useCall()
  const [v, setV] = useState({ stage: 'intro' as RaceHud['stage'], tip: '', split: '', leg: 0 }), play = director.race, lesson = ses.ctx.kind === 'lesson'
  useTick(() => {
    const p = director.race; if (!p?.hud.me) return
    call.show(callOf(p))
    const tip = tips && !lesson && p.setup.playerId ? tipOf(p, isTouch) : '', split = ses.drill ? drillSplit(p, ses.drill) : splitOf(p), { stage, leg } = p.hud
    if (stage !== v.stage || tip !== v.tip || split !== v.split || leg !== v.leg) setV({ stage, tip, split, leg })
  })
  if (!play) return null
  const own = !!play.setup.playerId, part = play.setup.part, solo = lesson || ses.ctx.kind === 'trial' || !!part && play.race.racers.length < 2, team = play.target.spec.legs.length > 1, active = own && (v.stage === 'run' || v.stage === 'count') && ses.phase === 'race'
  return <>
    <div className="hud" data-scene="race" data-lesson={lesson || undefined} data-stage={v.stage} data-card={ses.phase === 'card' || undefined}>
      <div className="tl">{!solo && <Standings />}{(team || !own) && <Runner leg={v.leg} />}</div>
      <div className="tr"><Figures /><PlayButtons /></div>
      <Stamina /><CourseStrip course={play.course} part={part} />
      <div className="mid"><div className="call" ref={call.ref} /><Note />{v.split && <p className="spl">{v.split}</p>}{v.tip && <p className="tip">{v.tip}</p>}</div>
      {!own && v.stage === 'run' && <div className="watchbar row"><Btn on={() => director.race?.follow(-1)}>Vorderer</Btn><Btn on={() => director.race?.follow(1)}>Hinterer</Btn><Btn pri on={endRace}>Zum Ergebnis</Btn></div>}
      {ses.phase === 'trialcard' && <TrialCard />}{ses.phase === 'card' && ses.drill && <RaceDrillCard drill={ses.drill} />}{own && !part && v.stage === 'finish' && ses.phase === 'race' && <div className="nextbtn"><Btn pri id="next" on={endRace}>Weiter</Btn></div>}
      {active && !isTouch && <KeyDock scene="race" scheme={play.hud.scheme} />}
    </div>
    {ses.ctx.kind === 'lesson' && <LessonPanel id={ses.ctx.id} />}
    {active && isTouch && <Pad scene="race" />}
  </>
}
