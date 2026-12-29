import * as THREE from 'three'
import type { VenueLook } from '../../data/venues.ts'
import type { Conditions } from '../../sim/wind.ts'
import { DEG, clamp, clamp01, lerp, smoothstep } from '../../sim/math.ts'
import { ATM } from './air.ts'

/** Cloud layer in kilometres, plus the colours that light it from the sun side, from above and from below. */
export interface SkyLook { cover: number; density: number; base: number; thick: number; scale: number; cirrus: number; disc: number; sun: THREE.Color; top: THREE.Color; bottom: THREE.Color; belt: THREE.Color }
export interface Atmosphere {
  sunDir: THREE.Vector3; sunColor: THREE.Color; sunIntensity: number
  zenith: THREE.Color; horizon: THREE.Color; glow: THREE.Color; ground: THREE.Color
  haze: number; fog: number; fogBase: number; fogFall: number; mist: number
  env: number; exposure: number; night: number; snowfall: number; flood: boolean; lamps: number
  /** Fraction of the clear-day sunlight, drives glints and warm rims on snow. */
  sunlight: number
  sky: SkyLook
  /** Shadows of drifting clouds: how dark, how wide in metres, how much of the ground, how fast in m/s. */
  shade?: { depth: number; size: number; cover: number; pace: number }
  /** How dark the land lies outside the floodlit venue, 0..1. */
  dim?: number
  /** Floodlight that takes over the shadows from the sun: height and turn against the sun in degrees. */
  key?: { height: number; turn: number; color: THREE.Color; intensity: number }
  keyDir?: THREE.Vector3
}
type Weather = Conditions['weather']
type Mood = Omit<Atmosphere, 'sunDir' | 'keyDir'>
const mixC = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), clamp01(t))
const C = (hex: string, gain = 1) => new THREE.Color(hex).multiplyScalar(gain)

/** low = 1 when the sun stands just above the ridge: colours warm up, contrast grows, mist lies in the valleys. */
function clearDay(low: number): Mood {
  return {
    sunColor: mixC('#fff1de', '#ffd0a0', low), sunIntensity: lerp(8.6, 7.4, low), zenith: mixC('#22569f', '#2f5f9e', low), horizon: mixC('#a9c8e6', '#c9cfd8', low), glow: mixC('#5c513c', '#b0703a', low),
    ground: mixC('#aab8c9', '#a3adbd', low), haze: 0.00009, fog: lerp(0.00012, 0.00024, low), fogBase: 0, fogFall: 0.011, mist: lerp(0.4, 1, low),
    env: lerp(0.72, 0.66, low), exposure: lerp(0.78, 0.9, low), night: 0, snowfall: 0, flood: false, lamps: 0.12, sunlight: 1,
    sky: { cover: lerp(0.3, 0.36, low), density: 1.9, base: 1.7, thick: 1.0, scale: 1.15, cirrus: 0.75, disc: 40, sun: mixC('#fff4e6', '#ffc995', low), top: C('#8fb0d8', 0.8), bottom: mixC('#7f93b0', '#6f7c98', low), belt: mixC('#000000', '#3a2430', low) },
    shade: { depth: 0.55, size: 520, cover: 0.27, pace: 6 },
  }
}
/** After sunset: cold snow under white floodlight, the last orange light only grazes edges and clouds. */
function dusk(): Mood {
  return {
    sunColor: C('#ff9a62'), sunIntensity: 0.26, zenith: C('#2b4470'), horizon: C('#8590a6'), glow: C('#ff8f45', 0.9), ground: C('#66718a'), haze: 0.00012, fog: 0.0004, fogBase: 0, fogFall: 0.012, mist: 1,
    env: 0.62, exposure: 0.86, night: 0, snowfall: 0, flood: true, lamps: 3.4, sunlight: 0.5, dim: 0.82, key: { height: 44, turn: 140, color: C('#e9f0ff'), intensity: 3.3 },
    sky: { cover: 0.43, density: 3.6, base: 1.6, thick: 1.0, scale: 1.1, cirrus: 1.1, disc: 30, sun: C('#ff9a5c', 0.95), top: C('#50658f', 0.75), bottom: C('#3a4666', 0.62), belt: C('#6a3f58', 0.55) },
  }
}
const overcast = (cover: number, light: number): SkyLook => ({ cover, density: 3.4, base: 1.1, thick: 0.9, scale: 1.35, cirrus: 0, disc: 0, sun: C('#eef1f5', light), top: C('#c3cfdc', 1), bottom: C('#66738a', 0.62), belt: C('#000000') })
/** Fair-weather clouds sail over the sun: bright patches wander across the forest. */
function brightDay(low: number): Mood {
  const day = clearDay(low); return { ...day, sunIntensity: day.sunIntensity * 0.94, env: day.env * 1.08, sunlight: 0.9, sky: { ...day.sky, cover: 0.4, density: 2.5, thick: 1.15, scale: 1.45, cirrus: 0.3 }, shade: { depth: 0.8, size: 330, cover: 0.44, pace: 9 } }
}
const COVERED: Record<Exclude<Weather, 'sun' | 'bright' | 'dusk'>, () => Mood> = {
  wind: () => ({
    sunColor: C('#fff3e4'), sunIntensity: 5.2, zenith: C('#4d6d96'), horizon: C('#b4c4d6'), glow: C('#4a4132'), ground: C('#9caabb'), haze: 0.0003, fog: 0.0006, fogBase: 0, fogFall: 0.013, mist: 0.35,
    env: 0.98, exposure: 0.88, night: 0, snowfall: 0, flood: false, lamps: 0.4, sunlight: 0.65, sky: { ...overcast(0.45, 1.5), density: 2.7, base: 1.3, thick: 0.95, scale: 1.7, cirrus: 0.7, disc: 22, top: C('#9fb4d0', 0.95), bottom: C('#6d7b92', 0.8) }, shade: { depth: 0.86, size: 240, cover: 0.52, pace: 21 },
  }),
  storm: () => ({
    sunColor: C('#e6ebf0'), sunIntensity: 1.2, zenith: C('#848e99'), horizon: C('#b3bbc4'), glow: C('#060606'), ground: C('#9ba3ad'), haze: 0.0034, fog: 0.0026, fogBase: 0, fogFall: 0.006, mist: 0.9,
    env: 1.45, exposure: 1.7, night: 0, snowfall: 1.6, flood: true, lamps: 2.6, sunlight: 0.03, sky: overcast(0.9, 0.7),
  }),
  cloud: () => ({
    sunColor: C('#eaf0f7'), sunIntensity: 1.9, zenith: C('#6f8093'), horizon: C('#b2bfcc'), glow: C('#1c1a16'), ground: C('#97a3b1'), haze: 0.00016, fog: 0.0005, fogBase: 0, fogFall: 0.011, mist: 0.8,
    env: 1.35, exposure: 1.24, night: 0, snowfall: 0, flood: false, lamps: 0.7, sunlight: 0.12, sky: overcast(0.62, 1.1),
  }),
  flurry: () => ({
    sunColor: C('#fff0de'), sunIntensity: 3.4, zenith: C('#5f7793'), horizon: C('#b9c5d2'), glow: C('#40372a'), ground: C('#9ba7b5'), haze: 0.0004, fog: 0.0007, fogBase: 0, fogFall: 0.011, mist: 0.9,
    env: 1.05, exposure: 0.9, night: 0, snowfall: 0.45, flood: true, lamps: 1.2, sunlight: 0.35, sky: { ...overcast(0.5, 1.25), cirrus: 0.3 },
  }),
  snow: () => ({
    sunColor: C('#ecf0f4'), sunIntensity: 1.5, zenith: C('#8f99a4'), horizon: C('#bfc7cf'), glow: C('#0c0c0b'), ground: C('#a4acb5'), haze: 0.0013, fog: 0.0012, fogBase: 0, fogFall: 0.008, mist: 0.5,
    env: 1.5, exposure: 1.8, night: 0, snowfall: 1, flood: true, lamps: 2, sunlight: 0.05, sky: overcast(0.8, 0.8),
  }),
  fog: () => ({
    sunColor: C('#eef0f2'), sunIntensity: 1.5, zenith: C('#98a5b2'), horizon: C('#bcc6d0'), glow: C('#2a251d'), ground: C('#a0a9b3'), haze: 0.0009, fog: 0.0042, fogBase: 0, fogFall: 0.018, mist: 1,
    env: 1.4, exposure: 1.1, night: 0, snowfall: 0, flood: true, lamps: 2.2, sunlight: 0.08, sky: overcast(0.72, 1),
  }),
  night: () => ({
    sunColor: C('#e6edff'), sunIntensity: 4.4, zenith: C('#0b1220'), horizon: C('#1f2938'), glow: C('#05070c'), ground: C('#66748c'), haze: 0.00016, fog: 0.0005, fogBase: 0, fogFall: 0.012, mist: 0.9,
    env: 1.25, exposure: 1.02, night: 1, snowfall: 0, flood: true, lamps: 3.4, sunlight: 0.35,
    sky: { cover: 0.5, density: 1.4, base: 1.6, thick: 0.8, scale: 1, cirrus: 0.2, disc: 0, sun: C('#4a5668', 0.14), top: C('#1a2233', 0.7), bottom: C('#2f3541', 0.6), belt: C('#000000') },
  }),
}
/** Height of the light source in degrees. Dusk pins the sun to the ridge, floodlight comes from the masts. */
function sunHeight(weather: Weather, look: VenueLook, hour: number, real?: number): number {
  if (weather === 'night') return 38
  if (weather === 'dusk') return clamp(real ?? 5, 3.6, 5.2)
  return Math.max(6.5, real ?? look.sunEl + (hour - 13) * -1.2)
}
const direction = (az: number, el: number) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize()
/** One atmosphere for everything. sun = true position for real places, azimuth relative to +z towards +x, degrees. */
export function makeAtmosphere(look: VenueLook, c: Conditions, sun?: { az: number; el: number }): Atmosphere {
  const az = (sun?.az ?? look.sunAz) * DEG, height = sunHeight(c.weather, look, c.hour, sun?.el), el = height * DEG
  const low = 1 - smoothstep(8, 24, height), mood = c.weather === 'sun' ? clearDay(low) : c.weather === 'bright' ? brightDay(low) : c.weather === 'dusk' ? dusk() : COVERED[c.weather]()
  return { ...mood, sunDir: direction(az, el), keyDir: mood.key && direction(az + mood.key.turn * DEG, mood.key.height * DEG) }
}
export function applyAtmosphere(a: Atmosphere) {
  ATM.set([a.horizon.r, a.horizon.g, a.horizon.b, a.haze, a.glow.r, a.glow.g, a.glow.b, a.fog, a.sunDir.x, a.sunDir.y, a.sunDir.z, a.fogBase, a.fogFall, a.mist, a.dim ?? a.night, a.shade?.depth ?? 0, a.zenith.r, a.zenith.g, a.zenith.b, a.sunlight, ATM[20]!, ATM[21]!, a.shade?.size ?? 500, a.shade?.cover ?? 0])
}
/** Clouds sail with the wind. `x` and `z` give its direction. */
export function driftClouds(a: Atmosphere, wind: { x: number; z: number }, dt: number) {
  if (!a.shade) return
  const s = Math.hypot(wind.x, wind.z) || 1; ATM[20]! += (wind.x / s) * a.shade.pace * dt; ATM[21]! += (wind.z / s) * a.shade.pace * dt
}
