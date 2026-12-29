import * as THREE from 'three'
import { clamp, damp } from '../../sim/math.ts'
import { gustFront } from '../../sim/wind.ts'

/**
 * The one wind of the scene. Trees, flags, cloth, hair, snow and sound all read it, and at the hill it carries the
 * very wind that the flight physics uses. uAir = wind vector in x and z, gusts, all in m/s, then the time.
 * uFront = direction in which gusts travel. It stays fixed during a session so that the fronts never jump.
 * uCreep = drifting snow 0..1 and the way in metres that the air has gone, and the clock of the gust fronts.
 */
export const air = { uAir: { value: new THREE.Vector4(0, -1, 0.5, 0) }, uFront: { value: new THREE.Vector2(0, -1) }, uCreep: { value: new THREE.Vector3(0, 0, 0) } }
const wanted = new THREE.Vector3(0, -1, 0.5); let clock: number | null = null

export const GLSL_WIND = /* glsl */ `
uniform vec4 uAir; uniform vec2 uFront; uniform vec3 uCreep;
/** Strength of the gust front over the point p, 0..1. */
float airGust(vec2 p) {
  float a = dot(p, uFront), c = dot(p, vec2(-uFront.y, uFront.x)), t = uCreep.z;
  return 0.5 + 0.27 * sin(a * 0.041 - t * 0.55 + 1.6 * sin(c * 0.027 + t * 0.07)) + 0.15 * sin(a * 0.113 - t * 1.31 + c * 0.061) + 0.08 * sin(a * 0.29 - t * 2.9 - c * 0.17);
}
/** Wind over the point p in m/s. */
vec2 airAt(vec2 p) { float s = length(uAir.xy); return (s > 0.01 ? uAir.xy / s : uFront) * max(0.0, s + uAir.z * (airGust(p) * 2.0 - 1.0)); }
/** How much a flexible thing gives way, 0..1. */
float airForce(float speed) { return 1.0 - exp(-speed * 0.26); }`

/** The same front as in GLSL_WIND, for things that move on the processor. */
export function gustAt(x: number, z: number): number {
  const { x: fx, y: fz } = air.uFront.value; return gustFront(x * fx + z * fz, z * fx - x * fz, air.uCreep.value.z)
}
export function windAt(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  const { x: wx, y: wz, z: gust } = air.uAir.value, s = Math.hypot(wx, wz), now = Math.max(0, s + gust * (gustAt(x, z) * 2 - 1))
  return s > 0.01 ? out.set((wx / s) * now, 0, (wz / s) * now) : out.set(air.uFront.value.x * now, 0, air.uFront.value.y * now)
}
export const windForce = (speed: number) => 1 - Math.exp(-speed * 0.26)

/** Wind of the session: `x` and `z` in m/s point where the air goes. */
export function setWind(x: number, z: number, gust: number) {
  wanted.set(x, z, gust); clock = null; air.uAir.value.set(x, z, gust, air.uAir.value.w)
  const s = Math.hypot(x, z); if (s > 0.05) air.uFront.value.set(x / s, z / s)
}
/** Follows the wind that the flight physics reports for this moment. Its gusts are already in it, only a small unrest between the trees remains. */
export function followWind(x: number, z: number) { wanted.set(x, z, 0.35) }
/** Lets the gust fronts run on the clock of the race, so that a skier feels the gust that bends the trees. */
export function followClock(t: number) { clock = t }
export function stepWind(dt: number, time: number) {
  const a = air.uAir.value, creep = air.uCreep.value; a.w = time
  a.x = damp(a.x, wanted.x, 2.2, dt); a.y = damp(a.y, wanted.y, 2.2, dt); a.z = damp(a.z, wanted.z, 2.2, dt)
  if (clock !== null && Math.abs(clock - creep.z) > 25) creep.z = clock
  creep.z += dt * (clock === null ? 1 : clamp(1 + (clock - creep.z) * 0.6, 0, 5))
  const speed = Math.hypot(a.x, a.y); creep.x = damp(creep.x, driftAt(speed + a.z * 0.8, loose), 1.2, dt); creep.y = (creep.y + (speed + 0.4) * dt) % 40000
}
/** Fine snow starts to creep over the surface at this wind, m/s near the ground (about two thirds of the wind at ten metres). New snow moves first, wet snow hardly at all. */
const LOOSE = { fresh: 2.3, cold: 2.8, packed: 3.6, wet: 6 }
export type SnowKind = keyof typeof LOOSE
let loose: SnowKind = 'packed'
export function setLooseness(snow: SnowKind) { loose = snow }
/** Drifting snow 0..1 for a wind in m/s. */
export const driftAt = (speed: number, snow: SnowKind) => clamp((speed - LOOSE[snow]) / 2.6, 0, 1)
