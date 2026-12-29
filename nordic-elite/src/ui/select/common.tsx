import type { LengthId } from '../../data/rules.ts'
import { myAthlete } from '../../game/quick.ts'
import type { Gender } from '../../sim/athlete.ts'
import { game, useGame } from '../../state/store.ts'
import { Flag, Seg } from '../kit.tsx'
import { keepSetupTab } from '../setupReturn.ts'

export const LENGTHS: [LengthId, string][] = [['short', 'Kurz'], ['half', 'Halb'], ['full', 'Original']]
export const LEVELS: [number, string][] = [[-14, 'Leicht'], [-6, 'Mittel'], [0, 'Elite'], [4, 'Hart']]

const mean = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) / values.length)
export function AthletePick({ g }: { g: Gender }) {
  useGame((s) => s.save.quick)
  const a = myAthlete(g), k = a.skills
  const choose = () => { keepSetupTab(game().tab); game().go('athletes', 'pick') }
  return <div className="field"><span className="lab">Athlet</span><button type="button" className="slab" onClick={choose}>
    <span><b>{a.first} {a.last}</b><small>Sprung {mean([k.jumpPower, k.jumpTech, k.flight, k.landing])}, Langlauf {mean([k.xcSpeed, k.endurance, k.sprint, k.xcTech])}</small></span><Flag n={a.nation} />
  </button></div>
}
export function ClassPick() {
  const quick = useGame((s) => s.save.quick), patch = useGame((s) => s.patch)
  return <Seg label="Klasse" v={quick.gender} set={(gender) => patch(() => ({ quick: { ...quick, gender } }))} items={[['m', 'Männer'], ['w', 'Frauen']]} />
}
