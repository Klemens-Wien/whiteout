/**
 * Derives wind and gate compensation from the physics, so compensation is neutral by construction.
 *   npm run balance            hill classes of src/data/hills.ts
 *   npm run balance real       hills of the real venues, as a record for src/data/realvenues.ts
 *   npm run balance real ruka  one venue only
 */
import { HILLS } from '../src/data/hills.ts'
import { REAL_VENUES } from '../src/data/realvenues.ts'
import { buildHill, type HillSpec } from '../src/sim/hill.ts'
import { flatSkills, juryGate, referenceDistance } from '../src/sim/jury.ts'
import type { Conditions } from '../src/sim/wind.ts'

const real = process.argv[2] === 'real', list: { spec: HillSpec; tag: string; alt: number }[] = real ? REAL_VENUES.flatMap((v) => v.hills.map((spec, i) => ({ spec, tag: `${v.id}:${i}`, alt: v.altitude }))) : Object.values(HILLS).map((spec) => ({ spec, tag: spec.id, alt: 900 }))
for (const { spec, tag, alt } of list.filter((h) => h.tag.startsWith(process.argv[3] ?? ''))) {
  const c: Conditions = { weather: 'cloud', tempC: -4, altitude: alt, wind: { mean: 0, gust: 0, cross: 0 }, snow: 'packed', hour: 13 }, hill = buildHill(spec), row: string[] = [], sum = [0, 0, 0]
  for (const top of real ? [65, 85, 95] : [45, 65, 85, 95]) {
    const g = juryGate(hill, c, top), sk = flatSkills(top), d = (w: number, dg = 0) => referenceDistance(hill, c, g + dg, sk, w)
    const head = ((d(1.2) - d(0)) / 1.2) * spec.meterValue, tail = ((d(0) - d(-1.2)) / 1.2) * spec.meterValue, gate = ((d(0, 2) - d(0, -2)) / (4 * spec.gateStep)) * spec.meterValue
    sum[0]! += head; sum[1]! += tail; sum[2]! += gate; row.push(`${top}: gate ${g}/${spec.gates} d ${d(0).toFixed(1)} head ${head.toFixed(1)} tail ${tail.toFixed(1)} gateF ${gate.toFixed(1)}`)
  }
  console.log(real ? `'${tag}': [${sum.map((q) => (q / row.length).toFixed(1)).join(', ')}],   // K${spec.k} HS${spec.hs} | ${row.join(' | ')}` : `${tag}\n  ${row.join('\n  ')}`)
}
