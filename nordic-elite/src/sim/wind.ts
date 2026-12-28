import { makeRng } from './rng.ts'
import { lerp } from './math.ts'

export interface WindSpec { mean: number; gust: number; cross: number }   // m/s, mean > 0 = head wind (helps)
export interface WindField { spec: WindSpec; head(t: number, x: number): number; cross(t: number, x: number): number }

/** Smooth, seeded wind along the hill. Sum of incommensurate travelling waves, so gusts move down the slope. */
export function makeWind(spec: WindSpec, seed: number): WindField {
  const r = makeRng(seed)
  const mk = () => Array.from({ length: 4 }, (_, i) => ({ f: r.range(0.12, 0.3) * (i + 1), k: r.range(0.008, 0.03) * (i + 1), p: r.range(0, 6.283), a: 1 / (1 + i * 0.6) }))
  const a = mk(), b = mk()
  const sum = (w: ReturnType<typeof mk>, t: number, x: number) => { let v = 0; for (const c of w) v += c.a * Math.sin(6.283 * c.f * t + c.k * x + c.p); return v / 1.7 }
  return { spec, head: (t, x) => spec.mean + spec.gust * sum(a, t, x), cross: (t, x) => spec.cross * 0.35 + spec.gust * 0.55 * sum(b, t, x) }
}

/** Weather that the climate tables know. Dusk and flurry are looks of a clear or a snowy day. */
export type ClimateWeather = Exclude<Conditions['weather'], 'dusk' | 'flurry'>
/** Conditions of one session. Shared by every competitor, weather only drifts slowly between starts. */
export interface Conditions {
  weather: 'sun' | 'cloud' | 'snow' | 'fog' | 'night' | 'dusk' | 'flurry'
  tempC: number
  altitude: number
  wind: WindSpec
  snow: 'cold' | 'packed' | 'fresh' | 'wet'
  hour: number
}
export const airDensity = (c: { tempC: number; altitude: number }) => 1.293 * Math.exp(-c.altitude / 8400) * (273.15 / (273.15 + c.tempC))
/** Glide friction on skis, before waxing. */
export const snowFriction = (c: Conditions) => ({ cold: 0.030, packed: 0.026, fresh: 0.036, wet: 0.034 })[c.snow] + Math.max(0, -10 - c.tempC) * 0.0007
/** Wind for start number i: the mean wanders through the session (seeded). */
export function windForStart(c: Conditions, seed: number, i: number): WindSpec {
  const r = makeRng(seed ^ 0x51ab), p1 = r.range(0, 6.28), p2 = r.range(0, 6.28)
  const wander = Math.sin(i * 0.21 + p1) * 0.6 + Math.sin(i * 0.083 + p2) * 0.4
  return { mean: c.wind.mean + wander * c.wind.gust * 0.9, gust: c.wind.gust, cross: lerp(-1, 1, (Math.sin(i * 0.13 + p2) + 1) / 2) * Math.abs(c.wind.cross) }
}
