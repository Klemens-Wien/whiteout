/** Derives wind and gate compensation from the physics, so compensation is neutral by construction. */
import { HILLS } from '../src/data/hills.ts'
import { buildHill } from '../src/sim/hill.ts'
import { flatSkills, juryGate, referenceDistance } from '../src/sim/jury.ts'
import type { Conditions } from '../src/sim/wind.ts'
const c: Conditions = { weather: 'cloud', tempC: -4, altitude: 900, wind: { mean: 0, gust: 0, cross: 0 }, snow: 'packed', hour: 13 }
for (const spec of Object.values(HILLS)) {
  const hill = buildHill(spec), row: string[] = []
  for (const top of [45, 65, 85, 95]) {
    const g = juryGate(hill, c, top), sk = flatSkills(top)
    const d = (w: number, dg = 0) => referenceDistance(hill, c, g + dg, sk, w)
    const head = (d(1.2) - d(0)) / 1.2, tail = (d(0) - d(-1.2)) / 1.2, gate = (d(0, 2) - d(0, -2)) / (4 * spec.gateStep)
    row.push(`top ${top}: gate ${g} d ${d(0).toFixed(1)} head ${(head * spec.meterValue).toFixed(1)} tail ${(tail * spec.meterValue).toFixed(1)} gateF ${(gate * spec.meterValue).toFixed(1)}`)
  }
  console.log(spec.id, '\n  ' + row.join('\n  '))
}
