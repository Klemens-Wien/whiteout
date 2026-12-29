import * as THREE from 'three'
import { AthleteModel, type AthleteOptions } from '../render/athlete/AthleteModel.ts'
import { Trail, landing, type Going } from './tracks.ts'
import type { SnowMarks } from '../render/world/marks.ts'
import { mannerOf, moodOf, personal, type Manner } from '../render/athlete/manner.ts'
import * as P from '../render/athlete/pose.ts'
import type { HillModel } from '../render/world/HillModel.ts'
import type { Particles } from '../render/world/particles.ts'
import { DEG, clamp01, damp, lerp, smooth, smoothstep } from '../sim/math.ts'
import { PARALLEL_TIME, TELEMARK_TIME, type JumpState } from '../sim/jump.ts'

/** Shows a jump state: places the athlete on the hill and picks the matching pose. Used by live jumps and replays. */
/** Air at the place of the athlete in m/s as the flight physics sees it. */
export interface JumpAir { head: number; cross: number }
const STILL: JumpAir = { head: 0, cross: 0 }
export class JumpActor {
  model: AthleteModel
  pos = new THREE.Vector3(); vel = new THREE.Vector3(0, 0, 1)
  air: JumpAir = STILL
  /** Snow surface that keeps the tracks of the skis, and how soft it is. */
  marks: SnowMarks | null = null; going: Going = landing('packed'); private trail = new Trail()
  private manner: Manner; private calm: JumpAir = { ...STILL }; private eyes = new THREE.Vector3()
  private hill: HillModel; private pitch = 0; private t = 0; private crashT = 0; private spin = 0
  constructor(hill: HillModel, opts: AthleteOptions) { this.hill = hill; this.manner = mannerOf(JSON.stringify(opts.look)); this.model = new AthleteModel(opts); this.model.rotation.order = 'YXZ' }
  reset() { this.crashT = 0; this.spin = 0; this.model.snap() }
  /** a -> b with factor f are two neighbouring simulation states. */
  update(a: JumpState, b: JumpState, f: number, dt: number, spray: Particles | null, cheer = 0) {
    const H = this.hill.placed.hill, o = this.hill.position, m = this.model; this.t += dt
    let y: number, z: number, x = 0, pitch: number, pose: P.Pose, rate = 14
    if (b.phase === 'gate' || b.phase === 'inrun') {
      const same = a.phase === b.phase, d = same ? lerp(a.dist, b.dist, f) : b.dist, r = H.inrun(d); y = r.y; z = r.x; pitch = r.angle
      if (b.phase === 'gate') { pose = P.GATE; rate = 7 } else {
        pose = P.mix(P.GATE, P.INRUN, smooth(b.clock / 0.9)); if (b.rise > 0.01) pose = P.mix(pose, P.PUSH, b.rise * 0.3); if (b.ext > 0) { pose = P.mix(P.INRUN, P.PUSH, smooth(b.ext)); rate = 45 }
        pose = P.mix(pose, pose, 0); pose.pp += b.p * 0.12; pose.pz += b.p * 0.05; pose.px -= b.r * 0.05; pose.pr += b.r * 0.12
      }
    } else if (b.phase === 'flight') {
      const same = a.phase === 'flight'; z = same ? lerp(a.x, b.x, f) : b.x; y = same ? lerp(a.y, b.y, f) : b.y; x = same ? lerp(a.drift, b.drift, f) : b.drift
      const gamma = Math.atan2(b.vy, b.vx), up = smooth((b.t - 0.02) / 0.55), q = b.mode === 'none' ? 0 : smooth(clamp01(b.prep / (b.mode === 'telemark' ? TELEMARK_TIME : PARALLEL_TIME)))
      const fly = -(gamma + b.aoa * DEG * (1 - 0.35 * q)); pitch = lerp(lerp(H.spec.alpha * DEG, fly, up), H.landAngle(Math.max(0, z)) * 0.96, q * q)
      pose = P.mix(P.mix(P.PUSH, P.flight(0, 0, 0, b.t), smooth(b.t / 0.28)), P.flight(b.open, b.p, b.r, b.t), smooth((b.t - 0.1) / 0.45)); rate = 24
      if (q > 0) { pose = P.mix(pose, P.REACH, q); if (b.mode === 'telemark') pose = P.mix(pose, P.telemark(0, b.r, b.p), q * 0.55) }
    } else {
      z = a.phase === 'outrun' ? lerp(a.x, b.x, f) : b.x; y = H.landY(z); x = b.drift; pitch = H.landAngle(z)
      const tele = b.mode === 'telemark' && b.telemark < 1.05 && b.t < 1.3, dip = Math.sin(Math.min(1, b.t / 0.5) * Math.PI) * 0.9; rate = 16
      if (b.t < 1.05) pose = tele ? P.telemark(0.25 + dip * 0.6, b.r, b.p) : P.squat(0.2 + dip, b.r, b.p)
      else pose = P.mix(tele ? P.telemark(0.1, b.r, b.p) : P.squat(0.15, b.r, b.p), P.OUTRUN, smooth((b.t - 1.05) / 0.6))
      if (z > H.xU + 4) { pose = P.mix(P.OUTRUN, P.PLOW, smoothstep(H.xU + 4, H.xU + 14, z)); if (spray && b.v > 3) spray.emit(o.x + x, o.y + y, o.z + z, 0, 1.2, b.v * 0.35, 3.4, 3, 0.4) }
      if (b.phase === 'done' || b.v < 1.5) { pose = cheer > 0.5 ? P.mix(P.OUTRUN, P.CHEER(this.t), smooth(cheer)) : P.OUTRUN; rate = 6 }
      if (spray && a.phase === 'flight') for (const s of [-1, 1]) spray.emit(o.x + x + s * 0.32, o.y + y + 0.05, o.z + z - 0.5, s * 1.1, 1.5, b.v * 0.62, 3.6, 46, 0.42)
      else if (spray && b.v > 6 && z < H.xU + 4 && Math.random() < 0.8) spray.emit(o.x + x + (Math.random() < 0.5 ? -0.25 : 0.25), o.y + y, o.z + z - 1.1, 0, 0.7, b.v * 0.5, 1.7, 2, 0.26)
    }
    if (b.crashed && b.phase !== 'flight') {
      this.crashT += dt; const k = Math.max(0, 1 - this.crashT / 3.4); this.spin += dt * (2.2 + b.v * 0.12) * k; pose = b.v > 1.5 ? P.tumble(this.crashT) : P.mix(P.tumble(this.crashT), P.OUTRUN, smooth((this.crashT - 3) / 1.4)); rate = 10
      if (spray && b.v > 2) spray.emit(o.x + x, o.y + y, o.z + z, 0, 1.5, b.v * 0.4, 4, 5, 0.6)
    } else if (!b.crashed) this.spin = 0
    this.pitch = b.phase === 'flight' && a.phase === 'inrun' ? pitch : this.pitch + (pitch - this.pitch) * damp(0, 1, b.phase === 'flight' ? 14 : 22, dt)
    m.position.set(o.x + x, o.y + y + 0.015, o.z + z); m.rotation.set(this.pitch, b.crashed && b.phase !== 'flight' ? this.spin * 0.7 : 0, b.phase === 'flight' ? -b.r * 0.16 : 0)
    this.pos.copy(m.position)
    if (b.phase === 'flight') this.vel.set(0, b.vy, b.vx).normalize(); else { const an = b.phase === 'inrun' || b.phase === 'gate' ? H.inrun(b.dist).angle : H.landAngle(z); this.vel.set(0, -Math.sin(an), Math.cos(an)) }
    m.update(this.alive(pose, b, dt, cheer), dt, rate); if (this.marks && b.phase === 'outrun' && dt > 0) this.trail.leave(this.marks, m, this.going)
  }
  /** Own posture, the gust in the suit and on the skis, and the face. */
  private alive(base: P.Pose, s: JumpState, dt: number, cheer: number): P.Pose {
    const { air, calm, manner } = this, soft = damp(0, 1, 1.4, dt); calm.head += (air.head - calm.head) * soft; calm.cross += (air.cross - calm.cross) * soft
    const fly = s.phase === 'flight', landed = s.phase === 'outrun' || s.phase === 'done', joy = landed && !s.crashed ? smooth(cheer) : 0
    const p = personal(base, fly || s.phase === 'inrun' ? { ...manner, crouch: manner.crouch * 0.5, hand: 0 } : manner, { t: this.t, tired: landed ? 0.12 : 0, work: s.phase === 'gate' ? 0.15 : 0, wind: 0 })
    if (fly) {
      const gust = Math.min(1, Math.abs(air.head - calm.head) * 0.5 + Math.abs(air.cross - calm.cross) * 0.6), side = Math.max(-1, Math.min(1, air.cross * 0.35)), shiver = (0.004 + 0.012 * gust) * Math.sin(this.t * 41), slow = Math.sin(this.t * 7.3) * gust
      p.pr += side * 0.05 + slow * 0.03; p.sr -= side * 0.04; p.L.hy += side * 0.05 + slow * 0.035; p.R.hy -= side * 0.05 + slow * 0.035; p.L.hx += gust * 0.05; p.R.hx += gust * 0.05
      p.L.kp += shiver; p.R.kp -= shiver * 0.8; p.L.kr += slow * 0.025; p.R.kr -= slow * 0.025
    }
    const ahead = this.eyes.copy(this.pos).addScaledVector(this.vel, 12); if (s.phase === 'gate') ahead.y -= 1.5
    this.model.feel({ ...moodOf({ tired: 0, work: fly ? 0.8 : s.phase === 'inrun' ? 0.6 : 0.1, joy }), breath: landed ? 0.35 : 0.05 }, joy > 0.3 ? null : ahead); return p
  }
  dispose() { this.model.removeFromParent(); this.model.dispose() }
}
