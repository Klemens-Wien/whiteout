import type { Skills } from './athlete.ts'
import type { Hill } from './hill.ts'
import { newJump, startJump, stepJump, TAKEOFF_TIME, TELEMARK_TIME, timeToGround, type JumpEnv } from './jump.ts'
import { airDensity, makeWind, snowFriction, type Conditions } from './wind.ts'

export const flatSkills = (v: number): Skills => ({ jumpPower: v, jumpTech: v, flight: v, landing: v, xcSpeed: v, endurance: v, sprint: v, xcTech: v, consistency: v, mental: v })

/** Textbook jump without errors: reference for jury and compensation factors. */
export function referenceDistance(hill: Hill, c: Conditions, gate: number, skills: Skills, headWind = c.wind.mean): number {
  const env: JumpEnv = { hill, wind: makeWind({ mean: headWind, gust: 0, cross: 0 }, 1), gate, rho: airDensity(c), mu: snowFriction(c), seed: 1 }
  const s = newJump(env)
  startJump(s)
  const j = { skills, massKg: 63, form: 1, assist: 1 }
  for (let i = 0; i < 4800 && s.phase !== 'outrun'; i++) {
    const land = s.phase === 'flight' && s.t > 1 && (s.mode !== 'none' || timeToGround(s, hill) < TELEMARK_TIME + 0.12)
    stepJump(s, { x: 0, y: 0.05, jump: s.phase === 'inrun' && s.dist / s.v <= TAKEOFF_TIME, land: land ? 'telemark' : 'none' }, env, j)
  }
  return s.distance
}

/** The jury picks the gate so that the best jumpers of the field land between K-point and hill size. */
export function juryGate(hill: Hill, c: Conditions, topSkill: number): number {
  const target = hill.spec.k + (hill.spec.hs - hill.spec.k) * 0.62
  const sk = flatSkills(topSkill)
  let best = 0, err = 1e9
  for (let g = 0; g < hill.spec.gates; g++) {
    const d = referenceDistance(hill, c, g, sk), e = Math.abs(d - target)
    if (e < err) { err = e; best = g }
  }
  return best
}
