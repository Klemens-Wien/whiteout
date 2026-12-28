import { describe, expect, it } from 'vitest'
import { VENUES, venueById } from '../src/data/venues.ts'
import { buildHill, meterValueFor } from '../src/sim/hill.ts'
import { makePilot, newJump, runJump, type JumpEnv } from '../src/sim/jump.ts'
import { scoreJump } from '../src/sim/judge.ts'
import { flatSkills, juryGate, referenceDistance } from '../src/sim/jury.ts'
import { makeRng } from '../src/sim/rng.ts'
import { allBoards, parseBoard, trialConditions, verify } from '../src/sim/trial.ts'
import { airDensity, makeWind, snowFriction } from '../src/sim/wind.ts'
import { jumpTapeOf } from './helpers.ts'

const J0 = 'jump:adlerjoch:0', b0 = parseBoard(J0), cond = trialConditions(b0), hill = buildHill(venueById('adlerjoch').hills[0]!)
const env = (o: Partial<JumpEnv> & { mean?: number } = {}): JumpEnv => ({ hill, wind: makeWind({ mean: o.mean ?? 0, gust: 0, cross: 0 }, 3), gate: juryGate(hill, cond, 80), rho: airDensity(cond), mu: snowFriction(cond), seed: 3, ...o })
const fly = (e: JumpEnv, skill = 80) => { const p = { skills: flatSkills(skill), massKg: 64, form: 1, assist: 0 }; return runJump(e, p, makePilot(e, p, makeRng(5))) }

describe('ski jump', () => {
  it('gives the same jump for the same seed and inputs', () => { const a = fly(env()), b = fly(env()); expect(b.distance).toBe(a.distance); expect(b.p).toBe(a.p) })
  it('flies further with head wind than with tail wind, and with a higher gate', () => { const d = (m: number) => fly(env({ mean: m })).distance; expect(d(1.5)).toBeGreaterThan(d(0) + 2); expect(d(0)).toBeGreaterThan(d(-1.5) + 2); const g = env().gate; expect(fly(env({ gate: g + 4 })).distance).toBeGreaterThan(fly(env({ gate: g - 4 })).distance + 4) })
  it('rewards skill', () => { const e = env(); expect(referenceDistance(hill, cond, e.gate, flatSkills(90))).toBeGreaterThan(referenceDistance(hill, cond, e.gate, flatSkills(60)) + 6) })
  it('makes the timing of the take-off count', () => { const good = verify(b0, jumpTapeOf(J0)).distance!; expect(good).toBeGreaterThan(verify(b0, jumpTapeOf(J0, { early: 0.12 })).distance! + 3); expect(good).toBeGreaterThan(verify(b0, jumpTapeOf(J0, { early: -0.09 })).distance! + 3) })
  it('makes the telemark count', () => { const a = verify(b0, jumpTapeOf(J0)).score!, b = verify(b0, jumpTapeOf(J0, { telemark: -1 })).score!; expect(a.telemark).toBe(true); expect(b.telemark).toBe(false); expect(a.stylePts).toBeGreaterThan(b.stylePts) })
  it('crashes when the balance is given away', () => { const s = newJump(env()); expect(s.crashed).toBe(false); expect(verify(b0, jumpTapeOf(J0, { lean: 1.4 })).score!.total).toBeLessThan(verify(b0, jumpTapeOf(J0)).score!.total - 20) })
  it('keeps good jumpers around the K point on every hill', () => { for (const b of allBoards().filter((q) => q.kind === 'jump')) { const h = buildHill(VENUES.find((v) => v.id === b.venue)!.hills[b.index]!), c = trialConditions(b), d = referenceDistance(h, c, juryGate(h, c, 80), flatSkills(80)); expect(d, b.id).toBeGreaterThan(h.spec.k * 0.9); expect(d, b.id).toBeLessThan(h.spec.hs + 2) } })
})
describe('scoring', () => {
  const st = { ...fly(env()) }, spec = hill.spec
  it('gives 60 points at the K point and the metre value beyond', () => { const at = (d: number) => scoreJump({ ...st, distance: d }, spec, 1, spec.baseGate).distancePts; expect(at(spec.k)).toBe(60); expect(at(spec.k + 10)).toBeCloseTo(60 + 10 * spec.meterValue, 5); expect(at(spec.k - 10)).toBeCloseTo(60 - 10 * spec.meterValue, 5) })
  it('uses the metre values of the rule book', () => { expect([70, 90, 120, 140].map(meterValueFor)).toEqual([2.2, 2, 1.8, 1.8]) })
  it('drops the best and the worst of five judges', () => { const s = scoreJump(st, spec, 1, spec.baseGate); expect(s.marks).toHaveLength(5); expect(s.counted.filter(Boolean)).toHaveLength(3); const c = s.marks.filter((_, i) => s.counted[i]); expect(s.stylePts).toBeCloseTo(c.reduce((a, b) => a + b, 0), 5); expect(Math.min(...s.marks)).toBeLessThanOrEqual(Math.min(...c)); expect(Math.max(...s.marks)).toBeGreaterThanOrEqual(Math.max(...c)) })
  it('compensates wind and gate in the right direction', () => { const w = (m: number) => { const e = env({ mean: m }); return scoreJump(fly(e), spec, 1, e.gate).windPts }; expect(w(1.5)).toBeLessThan(0); expect(w(-1.5)).toBeGreaterThan(0); expect(scoreJump(st, spec, 1, spec.baseGate - 3).gatePts).toBeGreaterThan(0); expect(scoreJump(st, spec, 1, spec.baseGate + 3).gatePts).toBeLessThan(0) })
  it('adds up', () => { const s = scoreJump(st, spec, 1, spec.baseGate - 2); expect(s.total).toBeCloseTo(Math.max(0, s.distancePts + s.stylePts + s.windPts + s.gatePts), 1) })
})
