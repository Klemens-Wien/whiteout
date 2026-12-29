import { DEG, clamp, lerp } from './math.ts'

/**
 * Jumping hill geometry after the FIS construction norm: straight in-run (gamma), cubic transition with
 * minimum radius r1, take-off table (alpha, t); knoll as cubic from the table foot to P, landing area P-K-L as
 * an arc of radius rL, transition r2 into the out-run. Origin = take-off edge, x forward, y up, metres.
 */
export interface HillSpec {
  id: string
  name: string
  k: number            // construction point (m, along the slope)
  hs: number           // hill size
  gamma: number; alpha: number; t: number; r1: number; e: number   // in-run (deg, m)
  s: number            // table height
  hn: number           // h/n ratio at K
  beta0: number; betaP: number; betaK: number; betaL: number       // landing slope angles (deg)
  rL: number; r2: number
  outrun: number       // flat length after the transition
  outrunRise: number   // deg, counter slope at the end
  gates: number        // number of start gates
  gateStep: number     // metres between gates along the in-run
  baseGate: number     // jury default gate (0 = lowest)
  meterValue: number   // points per metre
  windHead: number     // points per m/s head wind
  windTail: number     // points per m/s tail wind
  gateFactor: number   // points per metre of in-run
  trackWidth: number   // landing slope width at K
  cushion?: number     // flying hills: impact speeds count divided by this, see feltImpact
}

export interface Hill {
  spec: HillSpec
  /** Arc length of the in-run from the top gate to the edge. */
  inrunLen: number
  xK: number; yK: number; xL: number; xP: number; xU: number; yU: number; xEnd: number; yEnd: number
  inrun(dist: number): { x: number; y: number; angle: number; curv: number }
  landY(x: number): number
  landAngle(x: number): number
  /** Distance along the slope for a horizontal position: the "jump length". */
  landDist(x: number): number
  xAtDist(d: number): number
  gateDist(gate: number): number
}

const STEP = 0.25

export function buildHill(spec: HillSpec): Hill {
  // --- in-run, walked backwards from the edge -------------------------------------------------
  const al = spec.alpha * DEG, ga = spec.gamma * DEG, d = ga - al
  const l = 2 * spec.r1 * Math.sin(d) * Math.cos(d) ** 2
  const C = Math.tan(d) / (3 * l * l)
  const top = spec.e + 14                     // structure continues above the top gate
  const inX: number[] = [], inY: number[] = [], inA: number[] = []
  let x = 0, y = 0, xi = 0
  for (let q = 0; q <= top + STEP; q += STEP) {
    let ang: number
    if (q <= spec.t) ang = al
    else if (xi < l) { ang = al + Math.atan(3 * C * xi * xi) } else ang = ga
    inX.push(x); inY.push(y); inA.push(ang)
    x -= Math.cos(ang) * STEP
    y += Math.sin(ang) * STEP
    if (q > spec.t - STEP) xi += STEP * Math.cos(ang - al)
  }
  const inrun = (dist: number) => {
    const f = clamp(dist / STEP, 0, inX.length - 1.001), i = Math.floor(f), t = f - i
    return {
      x: lerp(inX[i]!, inX[i + 1]!, t), y: lerp(inY[i]!, inY[i + 1]!, t), angle: lerp(inA[i]!, inA[i + 1]!, t),
      curv: (inA[i + 1]! - inA[i]!) / STEP,
    }
  }

  // --- landing area. n is solved so that the arc length to K equals k -------------------------
  const b0 = spec.beta0 * DEG, bP = spec.betaP * DEG, bK = spec.betaK * DEG, bL = spec.betaL * DEG
  const rise = -spec.outrunRise * DEG
  const profile = (n: number) => {
    const h = n * spec.hn
    const xK = n, yK = -h
    const xP = xK + spec.rL * (Math.sin(bK) - Math.sin(bP)), yP = yK + spec.rL * (Math.cos(bK) - Math.cos(bP))
    const xL = xK + spec.rL * (Math.sin(bK) - Math.sin(bL)), yL = yK + spec.rL * (Math.cos(bK) - Math.cos(bL))
    const xU = xL + spec.r2 * Math.sin(bL), yU = yL + spec.r2 * (Math.cos(bL) - 1)
    const u = -yP - spec.s - xP * Math.tan(b0), v = xP * (Math.tan(bP) - Math.tan(b0))
    const xF = xU + spec.outrun * 0.55, xEnd = xU + spec.outrun
    const at = (px: number): number => {
      if (px <= 0) return -spec.s
      if (px <= xP) { const q = px / xP; return -spec.s - px * Math.tan(b0) - (3 * u - v) * q * q + (2 * u - v) * q * q * q }
      if (px <= xL) return yK + spec.rL * (Math.cos(bK) - Math.sqrt(1 - (Math.sin(bK) - (px - xK) / spec.rL) ** 2))
      if (px <= xU) { const sb = Math.sin(bL) - (px - xL) / spec.r2; return yL + spec.r2 * (Math.cos(bL) - Math.sqrt(1 - sb * sb)) }
      if (px <= xF) return yU
      const q = px - xF, len = xEnd - xF                                  // smooth counter slope
      return yU + Math.tan(-rise) * Math.min(q, len) * Math.min(1, q / len) * 0.5 + Math.max(0, q - len) * Math.tan(-rise)
    }
    return { at, xK, yK, xP, xL, xU, yU, xEnd }
  }
  let lo = spec.k * 0.6, hi = spec.k
  for (let it = 0; it < 40; it++) {
    const n = (lo + hi) / 2, p = profile(n)
    let arc = 0, py = p.at(0)
    const steps = 400
    for (let i = 1; i <= steps; i++) { const cy = p.at((n * i) / steps); arc += Math.hypot(n / steps, cy - py); py = cy }
    if (arc > spec.k) hi = n; else lo = n
  }
  const P = profile((lo + hi) / 2)
  const count = Math.ceil((P.xEnd + 30) / STEP) + 2
  const ly = new Float64Array(count), la = new Float64Array(count), ld = new Float64Array(count)
  for (let i = 0; i < count; i++) ly[i] = P.at(i * STEP)
  for (let i = 0; i < count; i++) {
    const a = ly[Math.max(0, i - 1)]!, b = ly[Math.min(count - 1, i + 1)]!
    la[i] = Math.atan2(a - b, (Math.min(count - 1, i + 1) - Math.max(0, i - 1)) * STEP)
    ld[i] = i === 0 ? 0 : ld[i - 1]! + Math.hypot(STEP, ly[i]! - ly[i - 1]!)
  }
  const sample = (arr: Float64Array, px: number) => {
    const f = clamp(px / STEP, 0, count - 1.001), i = Math.floor(f)
    return lerp(arr[i]!, arr[i + 1]!, f - i)
  }
  return {
    spec, inrunLen: spec.e, xK: P.xK, yK: P.yK, xP: P.xP, xL: P.xL, xU: P.xU, yU: P.yU, xEnd: P.xEnd, yEnd: P.at(P.xEnd),
    inrun,
    landY: (px) => sample(ly, px),
    landAngle: (px) => sample(la, px),
    landDist: (px) => sample(ld, px),
    xAtDist: (dist) => {
      let a = 0, b = count - 1
      while (b - a > 1) { const m = (a + b) >> 1; if (ld[m]! < dist) a = m; else b = m }
      return (a + (dist - ld[a]!) / Math.max(1e-6, ld[b]! - ld[a]!)) * STEP
    },
    gateDist: (gate) => spec.e - (spec.gates - 1 - clamp(gate, 0, spec.gates - 1)) * spec.gateStep,
  }
}

/** Points for a jump to the K-point: 60, on flying hills 120 (ICR). */
export const pointsAtK = (k: number) => (k >= 170 ? 120 : 60)
/** Flights beyond 200 m meet the slope at 5.9 to 6.9 m/s where large hills have 5.0 to 5.8 at the same share of K to HS. Without a scale every fifth flight near the hill size ended in a fall. */
export const feltImpact = (vn: number, spec: HillSpec) => vn / (spec.cushion ?? 1)
/** Meter value by construction point (ICR scale). */
export const meterValueFor = (k: number) => (k >= 170 ? 1.2 : k >= 100 ? 1.8 : k >= 80 ? 2.0 : k >= 70 ? 2.2 : k >= 60 ? 2.4 : 2.8)
