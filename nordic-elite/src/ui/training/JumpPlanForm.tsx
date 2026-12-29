import { venueById } from '../../data/venues.ts'
import { planJump } from '../../game/training.ts'
import type { JumpFocus } from '../../sim/coach.ts'
import { GATE_RANGE, WIND_RANGE, type Gusts, type JumpPlan } from '../../sim/drill.ts'
import { fmtNum } from '../../sim/trial.ts'
import { useGame } from '../../state/store.ts'
import { Seg } from '../kit.tsx'
import { AthletePick, ClassPick } from '../select/common.tsx'
import { HillCards } from '../select/HillCards.tsx'
import { PlacePicker } from '../select/PlacePicker.tsx'
import { WeatherCards } from '../select/WeatherCards.tsx'
import { Stepper } from './Stepper.tsx'

export const FOCUS: [JumpFocus, string][] = [['full', 'Ganzer Sprung'], ['table', 'Absprung'], ['air', 'Flug'], ['landing', 'Landung']]
const FOCUS_TEXT: Record<JumpFocus, string> = {
  full: 'Vom Balken bis in den Auslauf.', table: 'Der Trainer fährt an. Du übernimmst zweieinhalb Sekunden vor der Kante.',
  air: 'Der Trainer springt ab. Du übernimmst in der Luft.', landing: 'Der Trainer fliegt. Du übernimmst gut zwei Sekunden vor dem Aufsetzen.',
}
const GUSTS: [Gusts, string][] = [['none', 'Ruhig'], ['some', 'Leicht'], ['strong', 'Böig']]
const TEMPO: [number, string][] = [[1, 'Echtzeit'], [0.75, '75 %'], [0.5, '50 %']]
export const windText = (w: number) => (w === 0 ? 'Kein Wind' : `${fmtNum(Math.abs(w))} m/s ${w > 0 ? 'Aufwind' : 'Rückenwind'}`)
export const gateText = (g: number) => (g === 0 ? 'Normal' : `${Math.abs(g)} ${Math.abs(g) === 1 ? 'Luke' : 'Luken'} ${g > 0 ? 'höher' : 'tiefer'}`)

/** Everything that can change from jump to jump. Used on the page and beside the evaluation. */
export function JumpSettings({ plan }: { plan: JumpPlan }) {
  return <><Seg label="Schwerpunkt" v={plan.focus} set={(focus) => planJump({ focus })} items={FOCUS} />
    <div className="steppers"><Stepper label="Anlauf" value={plan.gate} show={gateText(plan.gate)} range={GATE_RANGE} set={(gate) => planJump({ gate })} />
      <Stepper label="Wind" value={plan.wind} show={windText(plan.wind)} range={WIND_RANGE} set={(wind) => planJump({ wind })} /></div>
    <Seg label="Böen" v={plan.gusts} set={(gusts) => planJump({ gusts })} items={GUSTS} />
    <Seg label="Tempo" v={plan.tempo} set={(tempo) => planJump({ tempo })} items={TEMPO} /></>
}
export function JumpPlanForm() {
  const plan = useGame((s) => s.save.training.jump), gender = useGame((s) => s.save.quick.gender), venue = venueById(plan.venue)
  return <div className="stack"><PlacePicker value={plan.venue} pick={(v) => planJump({ venue: v.id, hill: 0 })} />
    <div className="cols"><section className="stack"><HillCards venue={venue} value={plan.hill} set={(hill) => planJump({ hill })} /><ClassPick /><AthletePick g={gender} /></section>
      <section className="stack"><JumpSettings plan={plan} /><p className="mute small">{FOCUS_TEXT[plan.focus]}</p></section></div>
    <WeatherCards value={plan.weather} random={false} set={(weather) => { if (weather !== 'auto') planJump({ weather }) }} /></div>
}
