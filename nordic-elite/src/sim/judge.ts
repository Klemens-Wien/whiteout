import { feltImpact, pointsAtK, type HillSpec } from './hill.ts'
import type { JumpState } from './jump.ts'
import { TELEMARK_HOLD } from './jump.ts'
import { clamp, round1 } from './math.ts'
import { hashSeed, makeRng } from './rng.ts'

export interface JumpScore {
  distance: number
  distancePts: number
  marks: number[]           // five judges
  counted: boolean[]        // highest and lowest are dropped
  stylePts: number
  windAvg: number
  windPts: number
  gateDiff: number
  gatePts: number
  total: number
  telemark: boolean
  crashed: boolean
  timing: number
  takeoffKmh: number
  deductions: { flight: number; landing: number; outrun: number }
}

/** Deductions follow the ICR structure: flight max 5, landing max 5 (min. 2 without telemark), out-run max 7. */
export function scoreJump(s: JumpState, spec: HillSpec, seed: number, gate: number, opts: { style?: boolean; wind?: boolean } = {}): JumpScore {
  const rms = Math.sqrt(s.devFlight / Math.max(1, s.devN))
  const telemark = s.mode === 'telemark' && s.telemark >= TELEMARK_HOLD && !s.crashed
  const flight = clamp(0.2 + rms * 3.1 + Math.max(0, s.devPeak - 0.55) * 1.6 + (s.distance < spec.k * 0.8 ? 0.7 : 0), 0, 5)
  let landing = clamp(0.2 + s.landErr * 1.3 + Math.max(0, feltImpact(s.vn, spec) - 4.2) * 0.35 + (telemark ? 0 : 2), 0, 5)
  let outrun = clamp((s.devOut - 0.35) * 2.2, 0, 3)
  if (s.crashed) { landing = Math.max(landing, s.crashWhere === 'outrun' ? landing : 4.5); outrun = 7 }
  const rng = makeRng(hashSeed(seed, 'judges'))
  const marks = Array.from({ length: 5 }, () => {
    const eye = rng.gauss(0, 0.22)
    return clamp(Math.round((20 - flight - landing - outrun + eye) * 2) / 2, 0, 20)
  })
  const hi = marks.indexOf(Math.max(...marks))
  const lo = marks.findIndex((m, i) => i !== hi && m === Math.min(...marks.filter((_, q) => q !== hi)))
  const counted = marks.map((_, i) => i !== hi && i !== lo)
  const stylePts = opts.style === false ? 0 : marks.reduce((n, m, i) => n + (counted[i] ? m : 0), 0)
  const distancePts = round1(pointsAtK(spec.k) + (s.distance - spec.k) * spec.meterValue)
  const windAvg = s.windN ? s.windSum / s.windN : 0
  const windPts = opts.wind === false ? 0 : round1(windAvg > 0 ? -windAvg * spec.windHead : -windAvg * spec.windTail)
  const gateDiff = gate - spec.baseGate
  const gatePts = opts.wind === false ? 0 : round1(-gateDiff * spec.gateStep * spec.gateFactor)
  return {
    distance: s.distance, distancePts, marks, counted, stylePts, windAvg, windPts, gateDiff, gatePts,
    total: Math.max(0, round1(distancePts + stylePts + windPts + gatePts)), telemark, crashed: s.crashed,
    timing: s.pressErr, takeoffKmh: s.takeoffV * 3.6, deductions: { flight, landing, outrun },
  }
}
