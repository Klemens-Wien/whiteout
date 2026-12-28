import { buildHill } from '../src/sim/hill.ts'
import { HILLS } from '../src/data/hills.ts'
import { flatSkills, juryGate } from '../src/sim/jury.ts'
import { makePilot, runJump } from '../src/sim/jump.ts'
import { scoreJump } from '../src/sim/judge.ts'
import { airDensity, makeWind, snowFriction, type Conditions } from '../src/sim/wind.ts'
import { makeRng } from '../src/sim/rng.ts'
const c: Conditions = { weather: 'sun', tempC: -4, altitude: 800, wind: { mean: 0.2, gust: 0.9, cross: 0.3 }, snow: 'packed', hour: 13 }
for (const id of ['k90', 'k120', 'k140']) { const hill = buildHill(HILLS[id]!), g = juryGate(hill, c, 85)
  for (const s of [60, 72, 85]) { const N = 250, vn: number[] = [], st: number[] = [], d: number[] = [], dev: number[] = []; let fall = 0, par = 0
    for (let i = 0; i < N; i++) { const env = { hill, wind: makeWind(c.wind, i * 7), gate: g, rho: airDensity(c), mu: snowFriction(c), seed: i }, p = { skills: flatSkills(s), massKg: 64, form: makeRng(i).gauss(1, 0.02), assist: 0 }, q = runJump(env, p, makePilot(env, p, makeRng(i * 3 + 1))), sc = scoreJump(q, hill.spec, i, g); vn.push(q.vn); st.push(sc.stylePts); d.push(q.distance); dev.push(q.devOut); if (q.crashed) fall++; if (!sc.telemark) par++ }
    const f = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return [0.05, 0.5, 0.95].map((k) => b[Math.floor(k * N)]!.toFixed(1)).join('/') }
    console.log(id, 'skill', s, 'dist', f(d), 'vn', f(vn), 'style', f(st), 'devOut', f(dev), 'falls %', (fall / N * 100).toFixed(1), 'no telemark %', (par / N * 100).toFixed(1)) } }
