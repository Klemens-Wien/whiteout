import * as THREE from 'three'
import { consumeLatches, readControls, setGameKeys } from '../input/input.ts'
import { JumpIntent, type JumpCue, type JumpIntentOptions } from '../input/jumpIntent.ts'
import { LEVELS, jumpOptions } from '../input/levels.ts'
import type { AthleteOptions } from '../render/athlete/AthleteModel.ts'
import { NO_SHIFT, type Stage } from '../render/Stage.ts'
import { landHalf } from '../render/world/geo.ts'
import { landing } from './tracks.ts'
import { followWind } from '../render/world/windField.ts'
import { feel, type Feeling } from '../render/world/crowdMood.ts'
import type { HillModel } from '../render/world/HillModel.ts'
import { JUMP_DT, TAKEOFF_TIME, makePilot, newJump, startJump, stepJump, timeToGround, TELEMARK_TIME, type JumpEnv, type JumpInput, type JumpPilot, type JumpState, type JumperParams, type LandMode } from '../sim/jump.ts'
import { handover, makeCoach, type JumpFocus } from '../sim/coach.ts'
import { scoreJump, type JumpScore } from '../sim/judge.ts'
import { clamp, damp, smoothstep } from '../sim/math.ts'
import { jumpTape, quantJump } from '../sim/replay.ts'
import { hashSeed, makeRng } from '../sim/rng.ts'
import { jumpBoard, type Jumper } from './boards.ts'
import { emit } from './events.ts'
import { JumpActor } from './JumpActor.ts'
import { orbit } from './orbit.ts'

export type JumpCam = 'chase' | 'side' | 'tv' | 'ego'
export interface JumpSetup {
  hillIndex: number; env: JumpEnv; params: JumperParams; look: AthleteOptions
  control: 'player' | 'ai'
  camera: JumpCam
  beat: number            // distance that takes the lead, 0 = none
  scoring: { style: boolean; wind: boolean }
  pressure?: number
  intent?: JumpIntentOptions
  lag?: number            // seconds the cue is shown earlier, for devices with input delay
  auto?: boolean          // start without waiting (spectator view)
  who?: Jumper            // name on the big screen
  focus?: JumpFocus       // training: the coach skis up to this part, then the player takes over
  tempo?: number          // training: speed of the clock, 1 = real time
}
const SHIFT = { wide: 0.1, tall: 0.04 }
export type JumpStageName = 'intro' | 'ready' | 'run' | 'landed' | 'replay' | 'over'
/** Live values for the HUD, read every frame without going through React. */
export interface JumpHud { stage: JumpStageName; phase: JumpState['phase']; speed: number; p: number; r: number; toEdge: number; eta: number; wind: number; cross: number; dist: number; hgt: number; ttg: number; light: number; clock: number; timing: number; mode: LandMode; t: number; rise: number; release: boolean; down: boolean; coached: boolean; /** Clock of the stage at which the player took over from the coach. */ handed: number }

export class JumpPlay {
  hud: JumpHud = { stage: 'intro', phase: 'gate', speed: 0, p: 0, r: 0, toEdge: 99, eta: 9, wind: 0, cross: 0, dist: 0, hgt: 0, ttg: 9, light: 0, clock: 10, timing: NaN, mode: 'none', t: 0, rise: 0, release: false, down: false, coached: false, handed: -9 }
  score: JumpScore | null = null
  tape = jumpTape()
  state: JumpState; private prev: JumpState
  onScore: ((s: JumpScore, st: JumpState) => void) | null = null
  onStage: ((s: JumpStageName) => void) | null = null
  paused = false
  readonly setup: JumpSetup
  private stage: Stage; private hill: HillModel; private actor: JumpActor; private pilot: JumpPilot | null
  private acc = 0; private t = 0; private wait = 0; private intent: JumpIntent; private look = 0; private started = false; private after = 0; private cut = true
  private aHeld = false; private wantStart = false; private boardAt = -1
  private lead: { pilot: JumpPilot; until: number } | null = null
  private rep: { s: JumpState; p: JumpState; read: () => JumpInput; acc: number; t: number; cam: number } | null = null
  constructor(stage: Stage, setup: JumpSetup) {
    this.stage = stage; this.setup = setup; const v = stage.venue!
    this.hill = v.hills[setup.hillIndex]!; this.hill.setGate(setup.env.hill.gateDist(setup.env.gate)); this.hill.setLight(0); this.hill.setBeat(setup.beat > 0 ? setup.beat : -50)
    this.actor = new JumpActor(this.hill, setup.look); this.actor.marks = v.marks; this.actor.going = landing(v.conditions.snow); v.scene.add(this.actor.model)
    this.state = newJump(setup.env); this.prev = { ...this.state }
    this.pilot = setup.control === 'ai' ? makePilot(setup.env, setup.params, makeRng(hashSeed(setup.env.seed, 'pilot')), setup.pressure ?? 0) : null
    this.intent = new JumpIntent(this.options); this.hud.release = this.options.takeoff === 'release'
    if (setup.focus && setup.focus !== 'full') this.approach(setup.focus)
    setGameKeys(true); this.actor.update(this.state, this.state, 1, 0.016, null); this.wait = setup.auto ? 0.6 : 2.4
  }
  private get options() { return this.setup.intent ?? jumpOptions(LEVELS.standard) }
  private go(s: JumpStageName) { if (this.hud.stage !== s) { this.hud.stage = s; this.t = 0; this.cut = true; this.onStage?.(s) } }
  /** Training: the coach skis up to the part that is practised. The picture waits there for the player. */
  private approach(focus: Exclude<JumpFocus, 'full'>) {
    const { env, params } = this.setup, { from, until } = handover(env, params, focus), pilot = makeCoach(env), s = this.state
    startJump(s); while (s.clock < from) { const input = quantJump(pilot.control(s)); this.tape.push(input); stepJump(s, input, env, params) }
    this.prev = { ...s }; this.lead = { pilot, until }; this.hud.coached = true
  }
  /** Input of the next step: coach, computer or player. The hands change once, at the time set by `approach`. */
  private steer(s: JumpState, own: JumpInput | null): JumpInput {
    if (this.lead && s.clock >= this.lead.until) { this.lead = null; this.hud.coached = false; this.hud.handed = this.t; this.intent = new JumpIntent(this.options, this.aHeld); emit('green') }
    return this.lead ? this.lead.pilot.control(s) : own ?? this.pilot!.control(s)
  }
  /** Player leaves the gate (button, key or tap). */
  start() { this.wantStart = true }
  skipIntro() { if (this.hud.stage === 'intro') this.go('ready') }
  update(dt: number) {
    if (this.paused) dt = 0
    const h = this.hud, s = this.state, env = this.setup.env; this.t += dt; h.t = this.t; const c = readControls(dt)
    const press = c.a && !this.aHeld; this.aHeld = c.a; h.down = c.a; this.look = damp(this.look, c.look, 7, dt); if (dt > 0) consumeLatches()
    if (h.stage === 'intro' && (this.t > this.wait || (press && this.t > 0.4))) { this.go('ready'); this.wantStart = false }
    else if (h.stage === 'ready' && this.lead) { if ((press && this.t > 0.3) || this.wantStart) { this.started = true; this.go('run'); this.cut = false; emit('start') } this.wantStart = false }
    else if (h.stage === 'ready') {
      const gr = 1.1; h.light = this.t < 0.5 ? 0 : this.t < gr ? 1 : 2; this.hill.setLight(h.light as 0); if (h.light === 2 && this.t - dt < gr) emit('green')
      h.clock = Math.max(0, 10 - Math.max(0, this.t - gr))
      if (h.light === 2 && ((press && this.t > gr) || this.wantStart || h.clock <= 0 || this.pilot)) { startJump(s); this.prev = { ...s }; this.started = true; this.intent = new JumpIntent(this.options, true); this.go('run'); this.cut = false; emit('start') }
      this.wantStart = false
    }
    if (h.stage === 'run' && dt > 0) {
      this.acc += dt * (this.setup.tempo ?? 1)
      const own = this.pilot ? null : this.intent.read(c, s, this.cue(s))
      while (this.acc >= JUMP_DT && s.phase !== 'done') {
        this.acc -= JUMP_DT; Object.assign(this.prev, s)
        const inp = quantJump(this.steer(s, own))
        this.tape.push(inp); const ph = s.phase, pr = s.pressed; stepJump(s, inp, env, this.setup.params)
        if (!pr && s.pressed) emit('push')
        const now = s.phase as JumpState['phase']
        if (ph === 'inrun' && now === 'flight') { emit('edge', s.takeoffV); h.timing = s.pressErr }
        if (ph === 'flight' && now === 'outrun') { emit('land', s.vn); this.stage.shake = Math.min(2.4, s.vn * 0.4); if (s.crashed) emit('crash') }
        else if (ph === 'outrun' && s.crashed && !this.prev.crashed) emit('crash')
      }
      if (s.phase === 'outrun' && !this.score && s.t > 1.6 || s.phase === 'done' && !this.score) { this.score = scoreJump(finalState(s), env.hill.spec, env.seed, env.gate, this.setup.scoring) }
      if (s.phase === 'done') { this.after += dt; if (this.after > 0.9) { this.score = scoreJump(s, env.hill.spec, env.seed, env.gate, this.setup.scoring); this.go('landed'); emit('score', this.score.total); this.onScore?.(this.score, s) } }
    }
    const f = clamp(this.acc / JUMP_DT, 0, 1), spray = dt > 0 ? this.stage.venue!.spray : null
    this.blow(this.rep?.s ?? s)
    if (this.rep) this.runReplay(dt); else { this.actor.update(this.prev, s, f, Math.max(dt, 1e-4), spray, this.after > 0.3 && this.score && s.distance >= env.hill.spec.k * 0.97 && !s.crashed ? this.after : 0); this.camera(this.setup.camera, dt, s) }
    feel(this.stands(this.rep?.s ?? s), this.actor.pos, dt)
    // HUD values
    h.phase = s.phase; h.speed = s.v * 3.6; h.p = s.p; h.r = s.r; h.toEdge = s.dist; const cue = this.cue(s), lag = this.setup.lag ?? 0; h.eta = cue.takeoff - lag; h.rise = s.rise; h.wind = env.wind.head(s.clock, s.x); h.cross = env.wind.cross(s.clock, s.x); h.dist = s.phase === 'flight' ? env.hill.landDist(Math.max(0, s.x)) : s.distance; h.hgt = s.hgt; h.ttg = cue.landing - lag; h.mode = s.mode
    this.stage.focus.copy(this.actor.pos)
    if (this.stage.t > this.boardAt) { this.boardAt = this.stage.t + 0.7; this.stage.venue!.announce(jumpBoard(this.setup.who, h, s.phase === 'done' ? this.score : null, env.gate)) }
  }
  /** The stand claps the athlete down the track, holds its breath in the air and answers the length. */
  private stands(s: JumpState): Feeling {
    const { k } = this.setup.env.hill.spec, long = clamp((s.distance / k - 0.86) / 0.2, 0, 1)
    if (s.phase === 'inrun') return { excite: 0.4, tense: 0.35, rhythm: 0.85, pace: 1.2 }
    if (s.phase === 'flight') { const now = clamp((this.setup.env.hill.landDist(Math.max(0, s.x)) / k - 0.82) / 0.3, 0, 1); return { excite: 0.2 + 0.75 * now, tense: 1 - now, pace: 2.5 } }
    if (s.phase === 'outrun' || s.phase === 'done') return s.crashed ? { excite: 0.05, dismay: 1, pace: 3 } : { excite: 0.3 + 0.75 * long, hot: 0.35, radius: 40, rhythm: 0.1, pace: 3 }
    return { excite: 0.26, rhythm: 0.4, pace: 0.6 }
  }
  /** The wind of the flight physics moves the athlete, flags, trees and snow at the same moment. */
  private blow(s: JumpState) {
    const { wind } = this.setup.env, x = s.phase === 'flight' || s.phase === 'outrun' ? s.x : 0; this.actor.air = { head: wind.head(s.clock, x), cross: wind.cross(s.clock, x) }
    followWind(this.actor.air.cross, -this.actor.air.head)
  }
  private cue(s: JumpState): JumpCue { return { takeoff: s.phase === 'inrun' && s.v > 1 ? s.dist / s.v - TAKEOFF_TIME : 9, landing: s.phase === 'flight' ? timeToGround(s, this.setup.env.hill) - (TELEMARK_TIME + 0.1) : 9 } }
  private camera(mode: JumpCam, dt: number, s: JumpState) {
    const P = this.actor.pos, V = this.actor.vel, st = this.stage, h = this.hud, o = this.hill.position, H = this.setup.env.hill, pos = new THREE.Vector3(), look = new THREE.Vector3(); let fov = 52, rate = 9; const blur = h.stage === 'intro' || h.stage === 'landed' ? 1.8 : 0
    st.shadowRadius = 22
    if (h.stage === 'intro' || h.stage === 'ready') {
      if (h.stage === 'intro') { const a = 0.75 - this.t * 0.16; pos.set(P.x + Math.sin(a) * 4.4, P.y + 0.75, P.z + Math.cos(a) * 4.4); look.set(P.x, P.y + 0.55, P.z - 0.1); fov = 38; rate = this.cut ? 0 : 6 }
      else { pos.copy(P).addScaledVector(V, -4.1).add(new THREE.Vector3(0.0, 2.0, 0)); look.copy(P).addScaledVector(V, 9).y += 0.7; fov = 56; rate = this.cut ? 0 : 5 }
    } else if (h.stage === 'run' || h.stage === 'landed') {
      if (mode === 'ego' && s.phase !== 'done' && !s.crashed) { const up = s.phase === 'flight' ? 0.55 : s.phase === 'inrun' ? 0.86 + s.ext * 0.7 : 1.45; pos.copy(P).addScaledVector(V, s.phase === 'flight' ? 1.35 : 0.42).y += up; look.copy(pos).addScaledVector(V, 10).y += s.phase === 'flight' ? 0.6 : 0.9; fov = 74; rate = 40 }
      else if (mode === 'side' && s.phase !== 'done') { const away = s.phase === 'flight' ? 9 : 6; pos.copy(P).addScaledVector(V, 1.5).add(new THREE.Vector3(this.hill.side * away, 1.1, 0)); look.copy(P).addScaledVector(V, 2.2).y += 0.5; fov = 46; rate = 16 }
      else if (mode === 'tv' && s.phase !== 'done') { const shot = this.tvShot(s); pos.copy(shot.pos); look.copy(P).y += s.phase === 'flight' ? 0.35 : 0.8; fov = clamp(280 / Math.max(5, pos.distanceTo(P)), 9, 40); rate = shot.cam === this.lastShot ? 16 : 0; this.lastShot = shot.cam }
      else if (s.phase === 'inrun') { pos.copy(P).addScaledVector(V, -3.3 - s.v * 0.02).y += 1.6; look.copy(P).addScaledVector(V, 9).y += 0.75; fov = 55 + s.v * 0.32; rate = 26 }
      else if (s.phase === 'flight') { const q = smoothstep(0, 1.2, s.t); pos.copy(P).addScaledVector(V, -3.6 - q * 1.5).y += 1.45 + q * 0.75; pos.x += 0.5 * q; look.copy(P).addScaledVector(V, 11).y += 0.4 - q * 0.6; fov = 60; rate = 15 }
      else if (s.x < H.xU - 4 && s.t < 2.2) { pos.copy(P).addScaledVector(V, -5.2).y += 2.1; look.copy(P).addScaledVector(V, 7).y += 0.8; fov = 56; rate = 10 }
      else { const side = this.hill.side, zc = H.xEnd - 7; pos.set(o.x + side * 4.5, o.y + H.landY(zc) + 1.9, o.z + zc); look.copy(P).y += 0.95; const d = pos.distanceTo(P); fov = clamp(310 / Math.max(6, d), 4.6, 34); rate = this.lastTv ? 5 : 0; this.lastTv = true; if (h.stage === 'landed') { fov = clamp(170 / Math.max(6, d), 3.6, 28) } }
    }
    if (h.stage === 'ready' || (h.stage === 'run' && s.phase !== 'outrun')) orbit(pos, look, P, this.look * 0.5)
    st.shift = h.stage === 'landed' ? NO_SHIFT : SHIFT; st.aim({ pos, look, fov, blur }, rate, dt); this.cut = false
  }
  private lastTv = false; private lastShot = -1
  /** Fixed television positions beside the hill: table, slope, landing. */
  private tvShot(s: JumpState): { cam: number; pos: THREE.Vector3 } {
    const H = this.setup.env.hill, o = this.hill.position, side = -this.hill.side, beside = (z: number, away: number, up: number) => new THREE.Vector3(o.x + away, o.y + H.landY(z) + up, o.z + z)
    if (s.phase === 'inrun' || (s.phase === 'flight' && s.t < 0.75)) return { cam: 0, pos: new THREE.Vector3(o.x + side * 7, o.y + 2.1, o.z + 9.5) }
    if (s.phase === 'flight' && s.x <= H.xK * 0.42) { const z = H.xK * 0.36; return { cam: 1, pos: beside(z, -side * (landHalf(this.hill.placed, z) + 5), 7) } }
    const z = H.xL + 6; return { cam: 2, pos: beside(z, side * (landHalf(this.hill.placed, z) + 3.5), 3.4) }
  }
  /** Television replay from the input tape, slow at take-off and landing. */
  replay() {
    this.rep = { s: newJump(this.setup.env), p: newJump(this.setup.env), read: this.tape.reader(), acc: 0, t: 0, cam: -1 }; startJump(this.rep.s); this.actor.reset()
    while (this.rep.s.phase === 'inrun' && this.rep.s.dist > 34) stepJump(this.rep.s, this.rep.read(), this.setup.env, this.setup.params)
    this.rep.p = { ...this.rep.s }; this.go('replay')
  }
  stopReplay() { if (this.rep) { this.rep = null; this.actor.reset(); this.lastTv = false; this.go('landed') } }
  private runReplay(dt: number) {
    const r = this.rep!, s = r.s, env = this.setup.env, H = env.hill
    const sp = s.phase === 'inrun' ? (s.dist < 9 ? 0.32 : 0.8) : s.phase === 'flight' ? (s.t < 0.7 ? 0.32 : timeToGround(s, H) < 0.75 ? 0.35 : 0.9) : s.t < 0.9 ? 0.4 : 0.9
    r.acc += dt * sp; r.t += dt; while (r.acc >= JUMP_DT && s.phase !== 'done') { r.acc -= JUMP_DT; Object.assign(r.p, s); stepJump(s, r.read(), env, this.setup.params) }
    this.actor.update(r.p, s, clamp(r.acc / JUMP_DT, 0, 1), Math.max(dt * sp, 1e-4), dt > 0 ? this.stage.venue!.spray : null)
    const P = this.actor.pos, { cam, pos } = this.tvShot(s)
    const d = pos.distanceTo(P), look = P.clone(); look.y += s.phase === 'flight' ? 0.35 : 0.8
    this.stage.aim({ pos, look, fov: clamp(280 / Math.max(5, d), 9, 40) }, cam !== r.cam ? 0 : 16, dt); r.cam = cam
    if (s.phase === 'done' || (s.phase === 'outrun' && s.t > 2.4) || r.t > 16) this.stopReplay()
  }
  get running() { return this.started }
  dispose() { this.actor.dispose(); this.hill.setBeat(-50); setGameKeys(false) }
}
const finalState = (s: JumpState) => s
