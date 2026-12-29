import { venueById } from '../../data/venues.ts'
import { myAthlete } from '../../game/quick.ts'
import { startJumpDrill, startRaceDrill } from '../../game/training.ts'
import { loopFor, spanOf } from '../../sim/drill.ts'
import { useGame } from '../../state/store.ts'
import { Btn, Page } from '../kit.tsx'
import { LogBook } from './JumpLog.tsx'
import { FOCUS, JumpPlanForm, gateText, windText } from './JumpPlanForm.tsx'
import { RacePlanForm } from './RacePlanForm.tsx'
import { Hunts, Weekly } from './TimedBoards.tsx'

const TABS: [string, string][] = [['jump', 'Sprungtraining'], ['race', 'Langlauftraining'], ['log', 'Trainingsbuch'], ['trial', 'Bestenjagd'], ['week', 'Wochenaufgabe']]

function JumpFoot() {
  const plan = useGame((s) => s.save.training.jump), gender = useGame((s) => s.save.quick.gender), venue = venueById(plan.venue)
  return <><p className="summary grow"><b>{venue.place}, HS {venue.hills[plan.hill]!.hs}</b><small>{plan.focus === 'full' ? 'Ganzer Sprung' : `Nur ${FOCUS.find(([id]) => id === plan.focus)![1]}`}, {windText(plan.wind)}, Anlauf {gateText(plan.gate).toLowerCase()}</small></p>
    <Btn pri id="start" on={() => void startJumpDrill(myAthlete(gender))}>Auf die Schanze</Btn></>
}
function RaceFoot() {
  const plan = useGame((s) => s.save.training.race), gender = useGame((s) => s.save.quick.gender), span = spanOf(loopFor(plan), plan.section)
  return <><p className="summary grow"><b>{venueById(plan.venue).place}, {span.name}</b><small>{Math.round(span.to - span.from)} m, {plan.rival === 'ghost' ? 'gegen deine beste Fahrt' : plan.rival === 'pacer' ? 'gegen Weltklasse' : 'allein'}</small></p>
    <Btn pri id="start" on={() => void startRaceDrill(myAthlete(gender))}>In die Loipe</Btn></>
}
export function Training() {
  const tab = useGame((s) => s.tab) || 'jump', go = useGame((s) => s.go)
  return <Page title="Training" tabs={{ v: tab, items: TABS, set: (t) => go('training', t) }} foot={tab === 'jump' ? <JumpFoot /> : tab === 'race' ? <RaceFoot /> : undefined}>
    {tab === 'jump' && <JumpPlanForm />}{tab === 'race' && <RacePlanForm />}{tab === 'log' && <LogBook />}{tab === 'trial' && <Hunts />}{tab === 'week' && <Weekly />}
  </Page>
}
