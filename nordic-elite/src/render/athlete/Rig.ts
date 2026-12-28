import * as THREE from 'three'
import type { Gender } from '../../sim/athlete.ts'
import { RIG } from './assets.ts'
import type { Pose, SidePose } from './pose.ts'

const BONES = ['hips', 'spine', 'spine2', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'thighL', 'shinL', 'footL', 'clavR', 'armR', 'foreR', 'handR', 'thighR', 'shinR', 'footR'] as const
export type BoneName = (typeof BONES)[number]
const PARENT: Record<BoneName, BoneName | null> = { hips: null, spine: 'hips', spine2: 'spine', chest: 'spine2', neck: 'chest', head: 'neck', clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', thighL: 'hips', shinL: 'thighL', footL: 'shinL', clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR', thighR: 'hips', shinR: 'thighR', footR: 'shinR' }

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), v6 = new THREE.Vector3()
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), e1 = new THREE.Euler()

/** Orthonormal frame quaternion: z along `dir`, y as close as possible to `up`. */
function frame(out: THREE.Quaternion, dir: THREE.Vector3, up: THREE.Vector3) {
  const z = v5.copy(dir).normalize(), x = v6.copy(up).cross(z)
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0).cross(z)
  x.normalize()
  const yx = z.y * x.z - z.z * x.y, yy = z.z * x.x - z.x * x.z, yz = z.x * x.y - z.y * x.x
  m1.set(x.x, yx, z.x, 0, x.y, yy, z.y, 0, x.z, yz, z.z, 0, 0, 0, 0, 1)
  return out.setFromRotationMatrix(m1)
}

interface Limb { rest: THREE.Quaternion; len: number; dir: THREE.Vector3 }
export const BOOT_H = 0.085   // ankle joint above the ski
const TOE = 0.135              // binding in front of the ankle

/** Skeleton with identity rest rotations plus analytic IK for arms and legs. */
export class Rig {
  bones = {} as Record<BoneName, THREE.Bone>
  skeleton: THREE.Skeleton
  root = new THREE.Group()
  skiL = new THREE.Bone(); skiR = new THREE.Bone(); poleL = new THREE.Bone(); poleR = new THREE.Bone()
  private J = {} as Record<BoneName, THREE.Vector3>
  private W = {} as Record<BoneName, THREE.Quaternion>
  private limb = {} as Record<string, Limb>
  private grip = { L: new THREE.Vector3(), R: new THREE.Vector3() }
  private gripRest = { L: new THREE.Quaternion(), R: new THREE.Quaternion() }
  constructor(gender: Gender) {
    const info = RIG[gender]
    for (const b of BONES) {
      const j = (info.joints as unknown as Record<string, number[]>)[b]!
      this.J[b] = new THREE.Vector3(j[0], j[1], j[2]); this.W[b] = new THREE.Quaternion()
      const bone = new THREE.Bone(); bone.name = b; this.bones[b] = bone
    }
    for (const b of BONES) { const p = PARENT[b]; const bone = this.bones[b]; bone.position.copy(this.J[b]); if (p) { bone.position.sub(this.J[p]); this.bones[p].add(bone) } else this.root.add(bone) }
    const gear = [this.skiL, this.skiR, this.poleL, this.poleR]
    this.skeleton = new THREE.Skeleton([...BONES.map((b) => this.bones[b]), ...gear], [...BONES.map((b) => new THREE.Matrix4().makeTranslation(-this.J[b].x, -this.J[b].y, -this.J[b].z)), ...gear.map(() => new THREE.Matrix4())])
    this.root.add(...gear)
    const mk = (name: string, a: BoneName, b: BoneName, up: THREE.Vector3) => { const dir = this.J[b].clone().sub(this.J[a]); this.limb[name] = { len: dir.length(), dir: dir.clone().normalize(), rest: frame(new THREE.Quaternion(), dir, up).invert() } }
    for (const s of ['L', 'R'] as const) {
      const back = new THREE.Vector3(0, 0, -1)
      mk('thigh' + s, `thigh${s}`, `shin${s}`, Z); mk('shin' + s, `shin${s}`, `foot${s}`, Z)
      mk('arm' + s, `arm${s}`, `fore${s}`, back); mk('fore' + s, `fore${s}`, `hand${s}`, back)
      const g = (info.grip as unknown as Record<string, number[]>)[s]!, ax = (info.gripAxis as unknown as Record<string, number[]>)[s]!
      this.grip[s].set(g[0]!, g[1]!, g[2]!)
      this.gripRest[s] = frame(new THREE.Quaternion(), new THREE.Vector3(ax[0], ax[1], ax[2]), this.grip[s].clone().normalize()).invert()
    }
  }
  private set(b: BoneName, world: THREE.Quaternion) {
    this.W[b].copy(world)
    const p = PARENT[b]
    if (p) this.bones[b].quaternion.copy(q3.copy(this.W[p]).invert()).multiply(world)
    else this.bones[b].quaternion.copy(world)
  }
  /** Model space position of a joint for the current bone rotations. */
  private at(b: BoneName, out: THREE.Vector3): THREE.Vector3 {
    const p = PARENT[b]
    if (!p) return out.copy(this.bones[b].position)
    const local = new THREE.Vector3().copy(this.bones[b].position).applyQuaternion(this.W[p])
    return this.at(p, out).add(local)
  }
  /** Two bone IK from joint a over b to target; `pole` is the direction the middle joint bends to. */
  private ik(a: BoneName, b: BoneName, la: Limb, lb: Limb, target: THREE.Vector3, pole: THREE.Vector3) {
    const A = this.at(a, new THREE.Vector3()), D = v1.copy(target).sub(A)
    const max = la.len + lb.len - 0.002, d = Math.min(Math.max(D.length(), 0.12), max)
    D.normalize()
    const side = v2.copy(pole).addScaledVector(D, -pole.dot(D))
    if (side.lengthSq() < 1e-6) side.set(0, 0, 1)
    side.normalize()
    const ca = THREE.MathUtils.clamp((la.len * la.len + d * d - lb.len * lb.len) / (2 * la.len * d), -1, 1), sa = Math.sqrt(1 - ca * ca)
    const upDir = v3.copy(D).multiplyScalar(ca).addScaledVector(side, sa)
    const mid = v4.copy(A).addScaledVector(upDir, la.len), end = new THREE.Vector3().copy(A).addScaledVector(D, d)
    const bend = side.clone().addScaledVector(D, 0.0001)
    this.set(a, frame(q1, upDir, bend).multiply(la.rest))
    const low = end.sub(mid).normalize()
    this.set(b, frame(q1, low, bend).multiply(lb.rest))
  }
  /** Where the ankle sits for a given ski and heel lift. */
  private ankle(o: SidePose, m: number): THREE.Vector3 {
    q2.setFromEuler(e1.set(-o.kp, o.ky * m, o.kr * m, 'YXZ')); const foot = q2.clone().multiply(q3.setFromAxisAngle(X, o.heel))
    return new THREE.Vector3(0, BOOT_H, -TOE).applyQuaternion(foot).add(v1.set(0, 0.018, TOE).applyQuaternion(q2)).add(v1.set(o.fx * m, o.fy, o.fz))
  }
  /** How far the pelvis has to sink so that both legs reach their skis. */
  private sink(p: Pose): number {
    let down = 0
    for (const [s, o, m] of [['L', p.L, 1], ['R', p.R, -1]] as const) {
      const hip = this.at(`thigh${s}`, new THREE.Vector3()), a = this.ankle(o, m), max = this.limb['thigh' + s]!.len + this.limb['shin' + s]!.len - 0.004, flat = Math.hypot(hip.x - a.x, hip.z - a.z)
      if (flat < max) down = Math.max(down, hip.y - a.y - Math.sqrt(max * max - flat * flat))
    }
    return down
  }
  apply(p: Pose) {
    const { bones } = this
    bones.hips.position.set(p.px, p.py, p.pz)
    q1.setFromEuler(e1.set(p.pp, p.pw, p.pr, 'YXZ')); this.set('hips', q1); bones.hips.position.y -= this.sink(p)
    const n = 1 / 3
    let prev: BoneName = 'hips'
    for (const b of ['spine', 'spine2', 'chest'] as const) { q2.setFromEuler(e1.set(p.sp * n, p.sw * n, p.sr * n, 'YXZ')); q1.copy(this.W[prev]).multiply(q2); this.set(b, q1); prev = b }
    // head: absolute pitch and yaw, neck takes half of the way
    const headQ = new THREE.Quaternion().setFromEuler(e1.set(p.hp, p.hw + p.pw * 0.3, p.pr * 0.3, 'YXZ'))
    this.set('neck', q1.copy(this.W.chest).slerp(headQ, 0.5)); this.set('head', q1.copy(headQ))
    this.side('L', p.L, 1); this.side('R', p.R, -1)
  }
  private side(s: 'L' | 'R', o: SidePose, m: number) {
    const ski = s === 'L' ? this.skiL : this.skiR, pole = s === 'L' ? this.poleL : this.poleR
    // --- ski and leg
    ski.position.set(o.fx * m, o.fy, o.fz)
    ski.quaternion.setFromEuler(e1.set(-o.kp, o.ky * m, o.kr * m, 'YXZ'))
    q2.copy(ski.quaternion).multiply(q3.setFromAxisAngle(X, o.heel))
    const footQ = q2.clone()
    const ankle = this.ankle(o, m)
    const knee = new THREE.Vector3(o.kx * m + o.ky * m * 0.5, 0.1, 1)
    this.ik(`thigh${s}`, `shin${s}`, this.limb['thigh' + s]!, this.limb['shin' + s]!, ankle, knee)
    this.set(`foot${s}`, footQ)
    // --- arm. The shoulder girdle follows a third of the reach
    this.set(`clav${s}`, this.W.chest)
    const sh = this.at(`arm${s}`, new THREE.Vector3()), hand = new THREE.Vector3(o.hx * m, o.hy, o.hz)
    const up = THREE.MathUtils.clamp((hand.y - sh.y) * 0.5, -0.1, 0.32), fwd = THREE.MathUtils.clamp((hand.z - sh.z) * 0.32, -0.2, 0.25)
    q2.setFromEuler(e1.set(0, -fwd * m, up * m, 'YXZ')); this.set(`clav${s}`, q1.copy(this.W.chest).multiply(q2))
    const la = this.limb['arm' + s]!, lb = this.limb['fore' + s]!
    this.ik(`arm${s}`, `fore${s}`, la, lb, hand, new THREE.Vector3(o.ex * m, o.ey, o.ez))
    // --- hand and pole: the shaft runs through the fist from index to little finger
    const wrist = this.at(`hand${s}`, new THREE.Vector3())
    const shaft = new THREE.Vector3(o.tx * m, o.ty, o.tz).sub(wrist).normalize()
    const foreDir = new THREE.Vector3().copy(lb.dir).applyQuaternion(this.W[`fore${s}`])
    const palm = foreDir.addScaledVector(shaft, -foreDir.dot(shaft) * 0.9)
    if (palm.lengthSq() < 0.02) palm.set(0, 0, 1)
    const want = frame(new THREE.Quaternion(), shaft, palm).multiply(this.gripRest[s])
    // wrists have limits: at most ~70 degrees away from the forearm
    const rel = this.W[`fore${s}`].clone(), ang = rel.angleTo(want), lim = 1.25
    if (ang > lim) want.copy(rel.slerp(want, lim / ang))
    this.set(`hand${s}`, want)
    pole.position.copy(this.grip[s]).applyQuaternion(want).add(wrist)
    pole.quaternion.setFromUnitVectors(Y, v1.copy(shaft).negate())
  }
  headPosition(out: THREE.Vector3) { return this.at('head', out) }
}
