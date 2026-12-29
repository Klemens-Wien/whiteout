import * as THREE from 'three'
import { pose, type Pose } from './pose.ts'

/** How an athlete on foot holds the skis: across the right shoulder, or standing beside the left foot. */
export type Carry = 'shoulder' | 'upright'
interface Hold { at: [number, number, number]; tip: [number, number, number]; base: [number, number, number]; gap: number }
/** Place of the bindings, direction to the tips and where the visible running base points, all in the athlete frame (+x left, +z ahead). */
const HOLDS: Record<Carry, Hold> = {
  shoulder: { at: [-0.285, 1.8, -0.32], tip: [-0.27, 0.66, -0.7], base: [0.1, -0.7, -0.66], gap: 0.05 },
  upright: { at: [0.42, 1.03, 0.1], tip: [0.03, 1, -0.05], base: [-0.12, 0, 1], gap: 0.05 },
}
/** Two skis, laid deck to deck, as a child of the chest bone or of the root. */
export function skiPair(ski: THREE.BufferGeometry, material: THREE.Material, how: Carry): THREE.Group {
  const { at, tip, base, gap } = HOLDS[how], group = new THREE.Group(), z = new THREE.Vector3(...tip).normalize(), y = new THREE.Vector3(...base).negate(), x = y.clone().cross(z).normalize()
  y.copy(z).cross(x); group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); group.position.set(...at)
  const outer = new THREE.Mesh(ski, material), inner = new THREE.Mesh(ski, material); inner.rotation.z = Math.PI; inner.position.y = gap
  for (const m of [outer, inner]) { m.castShadow = m.receiveShadow = true; group.add(m) }
  return group
}
/** Without skis under the boots the soles are this much lower. */
export const ON_FOOT = 0.018
const S = Math.sin
export function carrying(how: Carry, t: number): Pose {
  const b = S(t * 1.3) * 0.004, s = S(t * 0.42), look = 0.10 * S(t * 0.23)
  if (how === 'shoulder') return pose({ px: -0.02 + 0.01 * s, py: 1.04 + b, pz: -0.02, pp: -0.02, pr: -0.03, sp: -0.01 + b * 2, sw: -0.05, sr: 0.03, hp: -0.02 + 0.02 * S(t * 0.6), hw: look,
    R: { hx: 0.12, hy: 1.215 + b, hz: 0.325, ex: 0.9, ey: -0.75, ez: -0.1, tx: -0.4, ty: 1.12, tz: 0.42, fx: 0.13, fz: 0.05, kx: 0.05 },
    L: { hx: 0.275, hy: 0.965, hz: 0.06, ex: 0.55, ey: -0.1, ez: -0.9, tx: 0.33, ty: 0.02, tz: 0.4, fx: 0.12, kx: 0.05 } })
  return pose({ px: 0.02 + 0.01 * s, py: 1.04 + b, pz: -0.02, pp: -0.02, sp: -0.02 + b * 2, sw: 0.04, sr: 0.01, hp: -0.03 + 0.02 * S(t * 0.6), hw: look,
    L: { hx: 0.37, hy: 1.28 + b, hz: 0.13, ex: 0.7, ey: -0.9, ez: -0.4, tx: 0.45, ty: 1.9, tz: 0.1, fx: 0.12, kx: 0.05 },
    R: { hx: 0.285, hy: 0.965, hz: 0.07, ex: 0.6, ey: -0.1, ez: -0.9, tx: 0.33, ty: 0.02, tz: 0.4, fx: 0.13, fz: 0.03, kx: 0.05 } })
}
