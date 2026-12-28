import { VENUES } from '../src/data/venues.ts'
import { buildCourse } from '../src/sim/course.ts'
import { makeRace, stepRace, gradeAt, type EntrySpec } from '../src/sim/race.ts'
import { makeRng } from '../src/sim/rng.ts'
import type { Athlete, RaceStyle } from '../src/sim/athlete.ts'
const styles: RaceStyle[] = ['front', 'pack', 'closer', 'climber']
for (const v of VENUES) for (const cs of v.courses) {
  const c = buildCourse(cs); let gmin = 0, gmax = 0, kmax = 0, prox = 1e9, pa = 0, pb = 0
  for (let i = 0; i < c.n; i++) { gmin = Math.min(gmin, c.grade[i]!); gmax = Math.max(gmax, c.grade[i]!); kmax = Math.max(kmax, Math.abs(c.curv[i]!))
    for (let j = i + 40; j < c.n - 40 + i && j < c.n; j += 2) { const d = Math.hypot(c.x[i]! - c.x[j]!, c.z[i]! - c.z[j]!); if (d < prox && Math.min(j - i, c.n - j + i) > 40) { prox = d; pa = i; pb = j } } }
  console.log(cs.id.padEnd(16), 'climb', c.climb.toFixed(0), 'grade', (gmin * 100).toFixed(1), (gmax * 100).toFixed(1), 'minR', (1 / kmax).toFixed(1), 'prox', prox.toFixed(0), pa * 2, pb * 2)
}
const v = VENUES.find((q) => q.id === (process.argv[2] ?? 'adlerjoch'))!, course = buildCourse(v.courses[0]!)
const r = makeRng(5)
const entries: EntrySpec[] = Array.from({ length: 40 }, (_, i) => {
  const base = 92 - i * 1.0, s = (d = 6) => Math.min(99, Math.max(5, r.gauss(base, d)))
  const a: Athlete = { id: 'a' + i, first: 'A', last: String(i), nation: 'AUT', gender: 'm', birthYear: 2000, massKg: r.gauss(66, 4), potential: 90, style: styles[i % 4]!, look: {} as never,
    skills: { jumpPower: 50, jumpTech: 50, flight: 50, landing: 50, xcSpeed: s(), endurance: s(), sprint: s(12), xcTech: s(), consistency: s(12), mental: 60 } }
  return { id: a.id, legs: [{ athlete: a, dist: 1e9 }], startAt: 0, grid: i, form: 1, wax: 1 }
})
const dt = Number(process.argv[3] ?? 0.1)
const race = makeRace({ course, entries, distance: 10000, mu: 0.028, rho: 1.15, wind: 0, seed: 3, gridCols: 5, reserveScale: 1, assist: { corner: 0 } })
let vmax = 0, over = 0, falls = 0; const t0 = performance.now(); const prev = new Map<string, number>()
while (!race.done && race.t < 4000) { stepRace(race, {}, dt); const a = race.racers[0]!; vmax = Math.max(vmax, a.v); for (const q of race.racers) { const p = prev.get(q.id) ?? q.rank; if (p !== q.rank) over++; prev.set(q.id, q.rank); if (q.fallT > 0 && q.fallT > 3.6 - dt * 1.5) falls++ } }
console.log('ms', (performance.now() - t0).toFixed(0), 'vmax km/h', (vmax * 3.6).toFixed(0), 'rank changes', over, 'falls', falls)
const f = [...race.racers].sort((a, b) => a.finishTime - b.finishTime)
for (const q of f.slice(0, 12).concat(f.slice(-3))) console.log(q.id.padEnd(4), q.athlete.style.padEnd(8), (q.finishTime / 60).toFixed(2), 'min  +' + (q.finishTime - f[0]!.finishTime).toFixed(1), 'cp/kg', (q.body.cp / q.athlete.massKg).toFixed(2), 'res', (q.body.reserve / q.body.reserveMax).toFixed(2), 'fat', q.body.fatigue.toFixed(2))
void gradeAt
