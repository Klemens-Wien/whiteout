import * as THREE from 'three'
import { clamp } from '../../sim/math.ts'
import { air, windAt } from '../world/windField.ts'

/** Air that streams past one athlete, shared by hair, suit and bib. uFlow in model space, uPull 0..1, uSwing in metres. */
export interface AirUniforms { [name: string]: THREE.IUniform; uFlow: { value: THREE.Vector3 }; uPull: { value: number }; uSwing: { value: THREE.Vector3 } }
export const AIR_PARS = 'uniform vec4 uAir; uniform vec3 uFlow, uSwing; uniform float uPull;'

const flow = new THREE.Vector3(), back = new THREE.Quaternion(), wantSwing = new THREE.Vector3()
const STIFF = 46, DRAG = 7, LONGEST_STEP = 0.034

/** Measures how the athlete moves through the wind and lets the tail of the hair swing after the head. */
export class Airflow {
  readonly u: AirUniforms = { uAir: air.uAir, uFlow: { value: new THREE.Vector3(0, 0, -1) }, uPull: { value: 0 }, uSwing: { value: new THREE.Vector3() } }
  private last = new THREE.Vector3(NaN); private speed = new THREE.Vector3(); private swing = new THREE.Vector3(); private rate = new THREE.Vector3(); private before = new THREE.Vector3()
  update(body: THREE.Object3D, dt: number) {
    if (dt <= 0) return
    const { last, speed } = this, at = body.position, jumped = !(last.distanceToSquared(at) < 9)
    if (jumped) speed.set(0, 0, 0); else { const k = 1 - Math.exp(-dt * 9); speed.x += ((at.x - last.x) / dt - speed.x) * k; speed.y += ((at.y - last.y) / dt - speed.y) * k; speed.z += ((at.z - last.z) / dt - speed.z) * k }
    last.copy(at)
    windAt(at.x, at.z, flow).sub(speed).applyQuaternion(back.copy(body.quaternion).invert())
    const strength = flow.length(); this.u.uFlow.value.copy(flow); this.u.uPull.value = clamp(strength / 24, 0, 1)
    this.pendulum(dt, strength)
  }
  private pendulum(dt: number, strength: number) {
    const { swing, rate, before } = this, h = Math.min(dt, LONGEST_STEP)
    wantSwing.copy(flow).multiplyScalar(0.0062); wantSwing.y += Math.min(0.05, strength * 0.0022); wantSwing.clampLength(0, 0.12)
    rate.x += (before.x - flow.x) * -0.010; rate.z += (before.z - flow.z) * -0.010; before.copy(flow)
    for (const a of ['x', 'y', 'z'] as const) { rate[a] += (STIFF * (wantSwing[a] - swing[a]) - DRAG * rate[a]) * h; swing[a] += rate[a] * h }
    this.u.uSwing.value.copy(swing.clampLength(0, 0.14))
  }
}

/** Cloth that ripples in the wind of the ride. `loose` = height of the waves in metres at full speed. */
export const RIPPLE = /* glsl */ `
float ripple_(vec3 p, float t) { return sin(p.y * 43. + p.x * 13. + 2. * sin(p.z * 19.) - t * 61.) * .55 + sin(p.y * 71. - p.x * 31. + t * 83.) * .3 + sin(p.y * 17. + p.z * 23. - t * 37.) * .4; }`
