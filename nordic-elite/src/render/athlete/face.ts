import * as THREE from 'three'
import { clamp, damp } from '../../sim/math.ts'

/** What the athlete feels, each 0..1: joy lifts the mouth, effort tightens the brow, breath opens the mouth. */
export interface Mood { joy: number; effort: number; breath: number }
export const CALM: Mood = { joy: 0, effort: 0, breath: 0 }

const BLINK_SECONDS = 0.17, GAZE_LIMIT = 0.42
const toEye = new THREE.Vector3(), turn = new THREE.Quaternion()

/** Lids, eyes and mouth of one head. Everybody blinks and looks around in an own rhythm. */
export class Face {
  /** Turn of the eyeballs to the side and up, radians. */
  readonly gaze: { value: THREE.Vector2 }
  mood: Mood = { ...CALM }
  /** World position that holds the attention, null lets the eyes wander. */
  target: THREE.Vector3 | null = null
  private mesh: THREE.SkinnedMesh
  private shut = -1; private wait: number; private rest = 0; private idle = new THREE.Vector2(); private t = Math.random() * 9
  constructor(mesh: THREE.SkinnedMesh, gaze: { value: THREE.Vector2 }) { this.mesh = mesh; this.gaze = gaze; this.wait = 0.4 + Math.random() * 3 }
  private set(name: string, value: number) { const k = this.mesh.morphTargetDictionary![name]; if (k !== undefined) this.mesh.morphTargetInfluences![k] = value }
  update(dt: number, head: THREE.Bone) {
    this.t += dt; this.blink(dt); this.look(dt, head)
    const { joy, effort, breath } = this.mood, m = this.mesh.morphTargetInfluences!, d = this.mesh.morphTargetDictionary!
    const ease = (name: string, to: number, rate: number) => { const k = d[name]; if (k !== undefined) m[k] = damp(m[k]!, to, rate, dt) }
    ease('smile', clamp(joy - effort * 0.4, 0, 1), 4); ease('strain', effort * 0.75, 5)
    ease('open', clamp(joy * 0.12 + breath * (0.30 + 0.32 * Math.max(0, Math.sin(this.t * (3.2 + breath * 2.4)))), 0, 0.8), 9)
  }
  private blink(dt: number) {
    this.wait -= dt
    if (this.wait < 0 && this.shut < 0) { this.shut = 0; this.wait = Math.random() < 0.14 ? 0.32 : 1.6 + Math.random() * 3.9 }
    if (this.shut >= 0) { this.shut += dt / BLINK_SECONDS; if (this.shut >= 1) this.shut = -1 }
    const down = this.shut < 0 ? 0 : this.shut < 0.35 ? this.shut / 0.35 : 1 - (this.shut - 0.35) / 0.65
    this.set('blink', clamp(down + Math.max(0, -this.gaze.value.y) * 0.5, 0, 1))
  }
  private look(dt: number, head: THREE.Bone) {
    this.rest -= dt
    if (this.rest < 0) { this.rest = 0.5 + Math.random() ** 2 * 2.6; const wide = this.target ? 0.03 : 0.16; this.idle.set((Math.random() - 0.5) * 2 * wide, (Math.random() - 0.55) * wide) }
    let x = this.idle.x, y = this.idle.y
    if (this.target) {
      head.getWorldPosition(toEye); toEye.set(this.target.x - toEye.x, this.target.y - toEye.y - 0.07, this.target.z - toEye.z).applyQuaternion(head.getWorldQuaternion(turn).invert())
      if (toEye.z > 0) { x += clamp(Math.atan2(toEye.x, toEye.z), -GAZE_LIMIT, GAZE_LIMIT); y += clamp(Math.atan2(toEye.y, toEye.z), -0.3, 0.25) }
    }
    const g = this.gaze.value; g.x = damp(g.x, x, 26, dt); g.y = damp(g.y, y, 26, dt)
  }
}
