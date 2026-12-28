import { HILLS } from '../src/data/hills.ts'
import { buildHill } from '../src/sim/hill.ts'
import { makePilot, runJump } from '../src/sim/jump.ts'
import { scoreJump } from '../src/sim/judge.ts'
import { makeRng } from '../src/sim/rng.ts'
import { makeWind } from '../src/sim/wind.ts'
import type { Skills } from '../src/sim/athlete.ts'
const flat = (v: number): Skills => ({ jumpPower: v, jumpTech: v, flight: v, landing: v, xcSpeed: v, endurance: v, sprint: v, xcTech: v, consistency: v, mental: v })
for (const spec of Object.values(HILLS)) {
  const hill = buildHill(spec)
  console.log(spec.id, 'xK', hill.xK.toFixed(1), 'yK', hill.yK.toFixed(1), 'arcK', hill.landDist(hill.xK).toFixed(1), 'dist xU', hill.landDist(hill.xU).toFixed(0), 'inrun top y', hill.inrun(spec.e).y.toFixed(1), 'xL', hill.landDist(hill.xL).toFixed(1))
  for (const v of [30, 50, 70, 85, 97]) {
    const n = 60, r: number[] = [], st: number[] = [], tot: number[] = [], vv: number[] = [], vn: number[] = []; let cr = 0, tele = 0, dur = 0
    for (let i = 0; i < n; i++) {
      const env = { hill, wind: makeWind({ mean: 0, gust: 0.6, cross: 0.4 }, i * 7 + 1), gate: spec.baseGate, rho: 1.18, mu: 0.03, seed: i * 31 + 5 }
      const j = { skills: flat(v), massKg: 63, form: 1, assist: 0 }
      const s = runJump(env, j, makePilot(env, j, makeRng(i * 13 + 3)))
      const sc = scoreJump(s, spec, i, spec.baseGate)
      r.push(s.distance); st.push(sc.stylePts); tot.push(sc.total); vv.push(s.takeoffV * 3.6); vn.push(s.vn); if (s.crashed) cr++; if (sc.telemark) tele++; dur += s.clock
    }
    const m = (a: number[]) => a.reduce((p, c) => p + c, 0) / a.length, sd = (a: number[]) => Math.sqrt(m(a.map((q) => (q - m(a)) ** 2)))
    console.log(`  skill ${v}: ${m(r).toFixed(1)}m ±${sd(r).toFixed(1)} max ${Math.max(...r)} style ${m(st).toFixed(1)} tot ${m(tot).toFixed(1)}±${sd(tot).toFixed(1)} v ${m(vv).toFixed(1)} vn ${m(vn).toFixed(1)} crash ${cr} tele ${tele}/${n}`)
  }
}
