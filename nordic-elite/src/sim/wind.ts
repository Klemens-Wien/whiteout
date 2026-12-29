import { makeRng } from './rng.ts'
import { clamp, lerp } from './math.ts'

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

/** Weather that the climate tables know. The others grow out of these: a bright day, a windy one, a snowstorm. */
export type ClimateWeather = Exclude<Conditions['weather'], 'dusk' | 'flurry' | 'bright' | 'wind' | 'storm'>
/** Conditions of one session. Shared by every competitor, weather only drifts slowly between starts. */
export interface Conditions {
  weather: 'sun' | 'bright' | 'cloud' | 'wind' | 'flurry' | 'snow' | 'storm' | 'fog' | 'dusk' | 'night'
  tempC: number
  altitude: number
  wind: WindSpec
  snow: 'cold' | 'packed' | 'fresh' | 'wet'
  hour: number
}
/** The same place and day under another weather: wind, snow surface and hour follow it. */
export function withWeather(c: Conditions, weather: Conditions['weather']): Conditions {
  const { mean, gust, cross } = c.wind, push = (v: number, more: number, most: number) => (v < 0 ? -1 : 1) * Math.min(most, Math.abs(v) * 0.6 + more), falling = weather === 'snow' || weather === 'storm'
  const wind = weather === 'wind' ? { mean: push(mean, 0.8, 1.7), gust: clamp(gust + 0.7, 1.2, 1.7), cross: push(cross, 1.5, 2.4) } : weather === 'storm' ? { mean: push(mean, 0.5, 1.3), gust: clamp(gust + 0.5, 1, 1.5), cross: push(cross, 1.2, 2) } : c.wind
  return { ...c, weather, wind, snow: falling ? 'fresh' : c.snow === 'fresh' ? 'packed' : c.snow }
}

/** Gust front that rolls over the land, 0..1. Everything that shows wind uses the same formula, see render/world/windField.ts. */
export const gustFront = (along: number, across: number, t: number) =>
  0.5 + 0.27 * Math.sin(along * 0.041 - t * 0.55 + 1.6 * Math.sin(across * 0.027 + t * 0.07)) + 0.15 * Math.sin(along * 0.113 - t * 1.31 + across * 0.061) + 0.08 * Math.sin(along * 0.29 - t * 2.9 - across * 0.17)
/** Air over a race course: x and z in m/s point where it goes, gust in m/s, powder 0..1 = new snow that has to be broken. */
export interface RaceAir { x: number; z: number; gust: number; powder: number }
const POWDER: Partial<Record<Conditions['weather'], number>> = { flurry: 0.2, snow: 0.6, storm: 1 }
export const raceAir = (c: Conditions): RaceAir => ({ x: c.wind.cross, z: -c.wind.mean, gust: c.wind.gust, powder: Math.max(POWDER[c.weather] ?? 0, c.snow === 'fresh' ? 0.25 : 0) })
/** Tail wind in m/s (negative = head wind) for somebody at (x, z) who moves along `heading`. */
export function tailWind(a: RaceAir, at: { x: number; z: number; heading: number }, t: number): number {
  const s = Math.hypot(a.x, a.z); if (s < 0.05) return 0
  const fx = a.x / s, fz = a.z / s, now = Math.max(0, s + a.gust * (gustFront(at.x * fx + at.z * fz, at.z * fx - at.x * fz, t) * 2 - 1)); return now * (fx * Math.sin(at.heading) + fz * Math.cos(at.heading))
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
