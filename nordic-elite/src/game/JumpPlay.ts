import * as THREE from 'three'
import { readControls, setGameKeys } from '../input/input.ts'
import type { AthleteOptions } from '../render/athlete/AthleteModel.ts'
import type { Stage } from '../render/Stage.ts'
import { landHalf } from '../render/world/geo.ts'
import { crowdState } from '../render/world/crowd.ts'
import type { HillModel } from '../render/world/HillModel.ts'
import { JUMP_DT, TAKEOFF_TIME, makePilot, newJump, startJump, stepJump, timeToGround, TELEMARK_TIME, type JumpEnv, type JumpInput, type JumpPilot, type JumpState, type JumperParams, type LandMode } from '../sim/jump.ts'
import { scoreJump, type JumpScore } from '../sim/judge.ts'
import { clamp, damp, smoothstep } from '../sim/math.ts'
import { jumpTape, quantJump } from '../sim/replay.ts'
import { hashSeed, makeRng } from '../sim/rng.ts'
import { emit } from './events.ts'
import { JumpActor } from './JumpActor.ts'

export type JumpCam = 'chase' | 'tv' | 'ego'
export interface JumpSetup {
  hillIndex: number; env: JumpEnv; params: JumperParams; look: AthleteOptions
  control: 'player' | 'ai'
  camera: JumpCam
  beat: number            // distance that takes the lead, 0 = none
  scoring: { style: boolean; wind: boolean }
  pressure?: number
  auto?: boolean          // start without waiting (spectator view)
}
export type JumpStageName = 'intro' | 'ready' | 'run' | 'landed' | 'replay' | 'over'
/** Live values for the HUD, read every frame without going through React. */
export interface JumpHud { stage: JumpStageName; phase: JumpState['phase']; speed: number; p: number; r: number; toEdge: number; eta: number; wind: number; cross: number; dist: number; hgt: number; ttg: number; light: number; clock: number; timing: number; mode: LandMode; t: number }

export class JumpPlay {
  hud: JumpHud = { stage: 'intro', phase: 'gate', speed: 0, p: 0, r: 0, toEdge: 99, eta: 9, wind: 0, cross: 0, dist: 0, hgt: 0, ttg: 9, light: 0, clock: 10, timing: NaN, mode: 'none', t: 0 }
  score: JumpScore | null = null
  tape = jumpTape()
  state: JumpState; private prev: JumpState
  onScore: ((s: JumpScore, st: JumpState) => void) | null = null
  onStage: ((s: JumpStageName) => void) | null = null
  paused = false
  readonly setup: JumpSetup
  private stage: Stage; private hill: HillModel; private actor: JumpActor; private pilot: JumpPilot | null
  private acc = 0; private t = 0; private wait = 0; private land: LandMode = 'none'; private started = false; private after = 0; private cut = true
  private aHeld = false; private bHeld = false; private wantStart = false; private jumped = false
  private rep: { s: JumpState; p: JumpState; read: () => JumpInput; acc: number; t: number; cam: number } | null = null
  constructor(stage: Stage, setup: JumpSetup) {
    this.stage = stage; this.setup = setup; const v = stage.venue!
    this.hill = v.hills[setup.hillIndex]!; this.hill.setGate(setup.env.hill.gateDist(setup.env.gate)); this.hill.setLight(0); this.hill.setBeat(setup.beat > 0 ? setup.beat : -50)
    this.actor = new JumpActor(this.hill, setup.look); v.scene.add(this.actor.model)
    this.state = newJump(setup.env); this.prev = { ...this.state }
    this.pilot = setup.control === 'ai' ? makePilot(setup.env, setup.params, makeRng(hashSeed(setup.env.seed, 'pilot')), setup.pressure ?? 0) : null
    setGameKeys(true); this.actor.update(this.state, this.state, 1, 0.016, null); this.wait = setup.auto ? 0.6 : 2.4
  }
  private go(s: JumpStageName) { if (this.hud.stage !== s) { this.hud.stage = s; this.t = 0; this.cut = true; this.onStage?.(s) } }
  /** Player leaves the gate (button, key or tap). */
  start() { this.wantStart = true }
  skipIntro() { if (this.hud.stage === 'intro') this.go('ready') }
  update(dt: number) {
    if (this.paused) dt = 0
    const h = this.hud, s = this.state, env = this.setup.env; this.t += dt; h.t = this.t; const c = readControls(dt)
    let press = c.a && !this.aHeld; const pressB = c.b && !this.bHeld; this.aHeld = c.a; this.bHeld = c.b
    if (h.stage === 'intro' && (this.t > this.wait || (press && this.t > 0.4))) { this.go('ready'); this.wantStart = false }
    else if (h.stage === 'ready') {
      const gr = 1.1; h.light = this.t < 0.5 ? 0 : this.t < gr ? 1 : 2; this.hill.setLight(h.light as 0); if (h.light === 2 && this.t - dt < gr) emit('green')
      h.clock = Math.max(0, 10 - Math.max(0, this.t - gr))
      if (h.light === 2 && ((press && this.t > gr) || this.wantStart || h.clock <= 0 || this.pilot)) { startJump(s); this.prev = { ...s }; this.started = true; this.aHeld = true; press = false; this.go('run'); this.cut = false; emit('start') }
      this.wantStart = false
    }
    if (h.stage === 'run' && dt > 0) {
      this.acc += dt
      if (press && s.phase === 'inrun') this.jumped = true
      if (s.phase === 'flight' && s.t > 0.8 && this.land === 'none') { if (press) this.land = 'telemark'; else if (pressB) this.land = 'parallel' }
      while (this.acc >= JUMP_DT && s.phase !== 'done') {
        this.acc -= JUMP_DT; Object.assign(this.prev, s)
        const inp = quantJump(this.pilot ? this.pilot.control(s) : { x: c.x, y: c.y, jump: this.jumped, land: this.land })
        this.tape.push(inp); const ph = s.phase, pr = s.pressed; stepJump(s, inp, env, this.setup.params)
        if (!pr && s.pressed) emit('push')
        const now = s.phase as JumpState['phase']
        if (ph === 'inrun' && now === 'flight') { emit('edge', s.takeoffV); h.timing = s.pressErr }
        if (ph === 'flight' && now === 'outrun') { emit('land', s.vn); this.stage.shake = Math.min(2.4, s.vn * 0.4); if (s.crashed) emit('crash'); crowdState.excite.value = s.distance > env.hill.spec.k ? 1 : 0.5 }
        else if (ph === 'outrun' && s.crashed && !this.prev.crashed) emit('crash')
      }
      if (s.phase === 'outrun' && !this.score && s.t > 1.6 || s.phase === 'done' && !this.score) { this.score = scoreJump(finalState(s), env.hill.spec, env.seed, env.gate, this.setup.scoring) }
      if (s.phase === 'done') { this.after += dt; if (this.after > 0.9) { this.score = scoreJump(s, env.hill.spec, env.seed, env.gate, this.setup.scoring); this.go('landed'); emit('score', this.score.total); this.onScore?.(this.score, s) } }
    }
    const f = clamp(this.acc / JUMP_DT, 0, 1), spray = dt > 0 ? this.stage.venue!.spray : null
    if (this.rep) this.runReplay(dt); else { this.actor.update(this.prev, s, f, Math.max(dt, 1e-4), spray, this.after > 0.3 && this.score && s.distance >= env.hill.spec.k * 0.97 && !s.crashed ? this.after : 0); this.camera(this.setup.camera, dt, s) }
    crowdState.excite.value = damp(crowdState.excite.value, s.phase === 'flight' ? 0.55 : s.phase === 'outrun' || s.phase === 'done' ? (s.crashed ? 0.1 : s.distance > env.hill.spec.k ? 0.95 : 0.4) : 0.22, s.phase === 'outrun' ? 3 : 0.6, dt)
    // HUD values
    h.phase = s.phase; h.speed = s.v * 3.6; h.p = s.p; h.r = s.r; h.toEdge = s.dist; h.eta = s.v > 1 ? s.dist / s.v - TAKEOFF_TIME : 9; h.wind = env.wind.head(s.clock, s.x); h.cross = env.wind.cross(s.clock, s.x); h.dist = s.phase === 'flight' ? env.hill.landDist(Math.max(0, s.x)) : s.distance; h.hgt = s.hgt; h.ttg = s.phase === 'flight' ? timeToGround(s, env.hill) - (TELEMARK_TIME + 0.1) : 9; h.mode = s.mode
    this.stage.focus.copy(this.actor.pos)
  }
  private camera(mode: JumpCam, dt: number, s: JumpState) {
    const P = this.actor.pos, V = this.actor.vel, st = this.stage, h = this.hud, o = this.hill.position, H = this.setup.env.hill, pos = new THREE.Vector3(), look = new THREE.Vector3(); let fov = 52, rate = 9
    st.shadowRadius = 22
    if (h.stage === 'intro' || h.stage === 'ready') {
      if (h.stage === 'intro') { const a = 0.75 - this.t * 0.16; pos.set(P.x + Math.sin(a) * 4.4, P.y + 0.75, P.z + Math.cos(a) * 4.4); look.set(P.x, P.y + 0.55, P.z - 0.1); fov = 38; rate = this.cut ? 0 : 6 }
      else { pos.copy(P).addScaledVector(V, -4.1).add(new THREE.Vector3(0.0, 2.0, 0)); look.copy(P).addScaledVector(V, 9).y += 0.7; fov = 56; rate = this.cut ? 0 : 5 }
    } else if (h.stage === 'run' || h.stage === 'landed') {
      if (mode === 'ego' && s.phase !== 'done' && !s.crashed) { const up = s.phase === 'flight' ? 0.55 : s.phase === 'inrun' ? 0.86 + s.ext * 0.7 : 1.45; pos.copy(P).addScaledVector(V, s.phase === 'flight' ? 1.35 : 0.42).y += up; look.copy(pos).addScaledVector(V, 10).y += s.phase === 'flight' ? 0.6 : 0.9; fov = 74; rate = 40 }
      else if (s.phase === 'inrun') { pos.copy(P).addScaledVector(V, -3.3 - s.v * 0.02).y += 1.6; look.copy(P).addScaledVector(V, 9).y += 0.75; fov = 55 + s.v * 0.32; rate = 26 }
      else if (s.phase === 'flight') { const q = smoothstep(0, 1.2, s.t); pos.copy(P).addScaledVector(V, -3.6 - q * 1.5).y += 1.45 + q * 0.75; pos.x += 0.5 * q; look.copy(P).addScaledVector(V, 11).y += 0.4 - q * 0.6; fov = 60; rate = 15 }
      else if (s.x < H.xU - 4 && s.t < 2.2) { pos.copy(P).addScaledVector(V, -5.2).y += 2.1; look.copy(P).addScaledVector(V, 7).y += 0.8; fov = 56; rate = 10 }
      else { const side = o.x < -20 ? -1 : 1, zc = H.xEnd - 7; pos.set(o.x + side * 4.5, o.y + H.landY(zc) + 1.9, o.z + zc); look.copy(P).y += 0.95; const d = pos.distanceTo(P); fov = clamp(310 / Math.max(6, d), 4.6, 34); rate = this.lastTv ? 5 : 0; this.lastTv = true; if (h.stage === 'landed') { fov = clamp(170 / Math.max(6, d), 3.6, 28) } }
    }
    st.shift = h.stage === 'landed' ? 0 : 0.1; st.aim({ pos, look, fov }, rate, dt); this.cut = false
  }
  private lastTv = false
  /** Television replay from the input tape, slow at take-off and landing. */
  replay() {
    this.rep = { s: newJump(this.setup.env), p: newJump(this.setup.env), read: this.tape.reader(), acc: 0, t: 0, cam: -1 }; startJump(this.rep.s); this.actor.reset()
    while (this.rep.s.phase === 'inrun' && this.rep.s.dist > 34) stepJump(this.rep.s, this.rep.read(), this.setup.env, this.setup.params)
    this.rep.p = { ...this.rep.s }; this.go('replay')
  }
  stopReplay() { if (this.rep) { this.rep = null; this.actor.reset(); this.lastTv = false; this.go('landed') } }
  private runReplay(dt: number) {
    const r = this.rep!, s = r.s, env = this.setup.env, H = env.hill, o = this.hill.position
    const sp = s.phase === 'inrun' ? (s.dist < 9 ? 0.32 : 0.8) : s.phase === 'flight' ? (s.t < 0.7 ? 0.32 : timeToGround(s, H) < 0.75 ? 0.35 : 0.9) : s.t < 0.9 ? 0.4 : 0.9
    r.acc += dt * sp; r.t += dt; while (r.acc >= JUMP_DT && s.phase !== 'done') { r.acc -= JUMP_DT; Object.assign(r.p, s); stepJump(s, r.read(), env, this.setup.params) }
    this.actor.update(r.p, s, clamp(r.acc / JUMP_DT, 0, 1), Math.max(dt * sp, 1e-4), dt > 0 ? this.stage.venue!.spray : null)
    const P = this.actor.pos, pos = new THREE.Vector3(), side = o.x < -20 ? 1 : -1, near = s.phase === 'flight' && s.x > H.xK * 0.42 || s.phase === 'outrun'
    const cam = s.phase === 'inrun' || (s.phase === 'flight' && s.t < 0.75) ? 0 : !near ? 1 : 2
    if (cam === 0) pos.set(o.x + side * 7.2, o.y - 0.2, o.z + 5.5); else if (cam === 1) { const z = H.xK * 0.36; pos.set(o.x - side * (landHalf(this.hill.placed, z) + 5), o.y + H.landY(z) + 7, o.z + z) } else { const z = H.xL + 6; pos.set(o.x + side * (landHalf(this.hill.placed, z) + 3.5), o.y + H.landY(z) + 3.4, o.z + z) }
    const d = pos.distanceTo(P), look = P.clone(); look.y += s.phase === 'flight' ? 0.35 : 0.8
    this.stage.aim({ pos, look, fov: clamp(280 / Math.max(5, d), 9, 40) }, cam !== r.cam ? 0 : 16, dt); r.cam = cam
    if (s.phase === 'done' || (s.phase === 'outrun' && s.t > 2.4) || r.t > 16) this.stopReplay()
  }
  get running() { return this.started }
  dispose() { this.actor.dispose(); this.hill.setBeat(-50); setGameKeys(false) }
}
const finalState = (s: JumpState) => s
