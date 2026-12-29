import { quantJump } from './replay.ts'
import type { Skills } from './athlete.ts'
import { sk } from './athlete.ts'
import { feltImpact, type Hill } from './hill.ts'
import type { WindField } from './wind.ts'
import { DEG, G, clamp, clamp01, lerp, smooth, smoothstep } from './math.ts'
import { hashSeed, makeRng, type Rng } from './rng.ts'

/**
 * Ski jump simulation. Fixed step, framework free, deterministic: (hill, conditions, skills, seed, inputs)
 * always produce the same jump. Player, opponents, tests and the server run this same code.
 */
export const JUMP_DT = 1 / 120
export type LandMode = 'none' | 'telemark' | 'parallel'
/** `high`: the athlete sits up in the in-run instead of holding the deep crouch, or stands up out of the telemark. */
export interface JumpInput { x: number; y: number; jump: boolean; land: LandMode; high?: boolean }
export type JumpPhase = 'gate' | 'inrun' | 'flight' | 'outrun' | 'done'

export interface JumpEnv { hill: Hill; wind: WindField; gate: number; rho: number; mu: number; seed: number }
export interface JumperParams { skills: Skills; massKg: number; form: number; assist: number }

export interface JumpState {
  phase: JumpPhase
  t: number            // time in the current phase
  clock: number
  dist: number         // in-run: metres left to the edge
  v: number            // speed along the track / slope
  x: number; y: number // flight position (hill frame)
  vx: number; vy: number
  drift: number        // lateral offset, metres
  p: number; pd: number // fore-aft balance: + forward, 0 = ideal
  r: number; rd: number // lateral balance
  ext: number          // leg extension 0 crouch .. 1 tall
  rise: number         // 0 deep crouch .. 1 sitting up, costs in-run speed
  push: number         // take-off velocity built up normal to the table
  pressed: boolean
  pressErr: number     // s, + early / - late. NaN until take-off
  aoa: number; open: number
  prep: number; mode: LandMode
  vn: number           // impact speed normal to slope
  telemark: number     // seconds held
  crashed: boolean
  crashWhere: '' | 'air' | 'landing' | 'outrun'
  distance: number
  takeoffV: number
  windSum: number; windN: number
  devFlight: number; devN: number; devPeak: number
  landErr: number
  devOut: number
  hgt: number          // height above the slope
}

export const newJump = (env: JumpEnv): JumpState => ({
  phase: 'gate', t: 0, clock: 0, dist: env.hill.gateDist(env.gate), v: 0, x: 0, y: 0, vx: 0, vy: 0, drift: 0,
  p: 0, pd: 0, r: 0, rd: 0, ext: 0, rise: 0, push: 0, pressed: false, pressErr: NaN, aoa: 14, open: 0, prep: 0, mode: 'none', vn: 0,
  telemark: 0, crashed: false, crashWhere: '', distance: 0, takeoffV: 0, windSum: 0, windN: 0, devFlight: 0, devN: 0, devPeak: 0,
  landErr: 0, devOut: 0, hgt: 0,
})

export const TAKEOFF_TIME = 0.3
export const TELEMARK_TIME = 0.5
export const PARALLEL_TIME = 0.3
export const TELEMARK_HOLD = 0.7
/** Ideal angle of attack over flight time, degrees. */
export const idealAoa = (t: number) => lerp(15, 34, smooth(t / 1.15))

interface Noise { a: number; b: number; c: number; d: number }
const noiseCache = new WeakMap<JumpEnv, Noise>()
const jitter = (env: JumpEnv): Noise => {
  let n = noiseCache.get(env)
  if (!n) { const r = makeRng(hashSeed(env.seed, 'jit')); n = { a: r.range(0, 6), b: r.range(0, 6), c: r.range(0, 6), d: r.range(0, 6) }; noiseCache.set(env, n) }
  return n
}

export function startJump(s: JumpState) { if (s.phase === 'gate') { s.phase = 'inrun'; s.t = 0; s.v = 0.6 } }

export function stepJump(s: JumpState, inp: JumpInput, env: JumpEnv, j: JumperParams): void {
  const dt = JUMP_DT, { skills } = j
  s.t += dt; s.clock += dt
  const ux = clamp(inp.x, -1, 1), uy = clamp(inp.y, -1, 1), nz = jitter(env)
  const mass = j.massKg + 7

  if (s.phase === 'gate') return

  if (s.phase === 'inrun') {
    const tr = env.hill.inrun(s.dist)
    const tech = sk(skills.jumpTech, 0, 1)
    // balance over the skis: rail chatter plus the compression in the transition curve
    const squeeze = tr.curv * s.v * s.v / G
    const chatter = Math.sin(s.clock * 5.1 + nz.a) * 0.6 + Math.sin(s.clock * 8.7 + nz.b) * 0.4
    const inst = lerp(2.6, 1.5, tech), noise = lerp(1.7, 0.7, tech) * (s.v / 26)
    s.pd += (inst * s.p - 2.2 * s.pd + uy * 7 - squeeze * 1.6 * (0.6 + 0.4 * Math.sin(nz.c)) + chatter * noise - j.assist * 5 * s.p) * dt
    s.p = clamp(s.p + s.pd * dt, -1.25, 1.25)
    if (Math.abs(s.p) >= 1.25) s.pd = 0
    s.rd += (1.4 * s.r - 2.6 * s.rd + ux * 6 + Math.sin(s.clock * 6.3 + nz.d) * noise * 0.7 - j.assist * 5 * s.r) * dt
    s.r = clamp(s.r + s.rd * dt, -1, 1)
    // take-off push
    if (inp.jump && !s.pressed) { s.pressed = true; s.t = 0 }
    const vPush = lerp(1.95, 2.72, skills.jumpPower / 100) * j.form * (1 - 0.32 * Math.min(1, s.p * s.p + 0.5 * s.r * s.r))
    if (s.pressed) {
      const before = s.ext
      s.ext = Math.min(1, s.ext + dt / TAKEOFF_TIME)
      if (s.ext < 1 || before < 1) s.push = vPush * smooth(s.ext)
      else if (s.t > TAKEOFF_TIME + lerp(0.008, 0.035, tech)) s.push *= Math.exp(-dt / 0.13)
    }
    s.rise = clamp01(s.rise + (inp.high ? 2.2 : -3.2) * dt)
    const cda = lerp(0.15, 0.125, tech) * (1 + 0.4 * s.rise) * (1 + 0.8 * s.p * s.p + 0.4 * s.r * s.r) + s.ext * s.ext * 0.32
    const head = env.wind.head(s.clock, -s.dist) * 0.6
    const rel = s.v + head
    const normal = G * Math.cos(tr.angle) + tr.curv * s.v * s.v
    const a = G * Math.sin(tr.angle) - (env.mu * 0.45) * normal - 0.5 * env.rho * cda * rel * Math.abs(rel) / mass
    s.v = Math.max(0.3, s.v + a * dt)
    s.dist -= s.v * dt
    if (s.dist <= 0) {
      const ang = env.hill.spec.alpha * DEG
      s.takeoffV = s.v
      s.pressErr = s.pressed ? s.t - TAKEOFF_TIME : -TAKEOFF_TIME
      const late = clamp(s.pressErr / 0.12, -1, 1)
      const vn = s.push
      s.vx = s.v * Math.cos(ang) + vn * Math.sin(ang)
      s.vy = -s.v * Math.sin(ang) + vn * Math.cos(ang)
      s.x = 0; s.y = 0; s.t = 0; s.phase = 'flight'
      // timing error turns the body: early = upright (back), late = no rotation support
      s.p = clamp(s.p * 0.45 - Math.abs(late) * 0.28, -0.9, 0.9); s.pd = -0.35 * late + s.pd * 0.3
      s.r *= 0.5; s.rd *= 0.5
    }
    return
  }

  if (s.phase === 'flight') {
    const fl = sk(skills.flight, 0, 1), tech = sk(skills.jumpTech, 0, 1)
    const wh = env.wind.head(s.clock, s.x), wc = env.wind.cross(s.clock, s.x)
    s.windSum += wh; s.windN++
    s.open = smooth((s.t - 0.12) / lerp(0.75, 0.42, tech))
    if (inp.land !== 'none' && s.mode === 'none' && s.t > 0.8) { s.mode = inp.land; s.prep = 0 }
    if (s.mode !== 'none') s.prep += dt
    const q = s.mode === 'none' ? 0 : clamp01(s.prep / (s.mode === 'telemark' ? TELEMARK_TIME : PARALLEL_TIME))
    // balance in the air: unstable pendulum, gusts and own rotation push the jumper out of the ideal line
    const gust = lerp(0.95, 0.42, fl), inst = lerp(3.4, 1.9, fl), wob = Math.sin(s.clock * 3.3 + nz.a) + 0.6 * Math.sin(s.clock * 5.9 + nz.c)
    const settle = q > 0 ? 3.5 * q : 0
    s.pd += ((inst - settle) * s.p - 2.4 * s.pd + uy * 7.5 - 0.35 - (wh - env.wind.spec.mean) * gust * 0.8 + wob * gust * 0.9 - j.assist * 6 * s.p) * dt
    s.p += s.pd * dt
    s.rd += ((inst - 0.4 - settle) * s.r - 2.4 * s.rd + ux * 7.5 + wc * gust * 0.75 + Math.sin(s.clock * 2.7 + nz.b) * gust * 0.8 - j.assist * 6 * s.r) * dt
    s.r += s.rd * dt
    if (s.p > 1.3 || s.r > 1.3 || s.r < -1.3) { s.crashed = true; s.crashWhere = 'air' }
    s.p = clamp(s.p, -1.4, 1.3); s.r = clamp(s.r, -1.3, 1.3)
    if (s.p <= -1.4) s.pd = 0
    s.aoa = clamp(idealAoa(s.t) - s.p * 15, 4, 62)
    const a = s.aoa, stall = 1 - 0.5 * smoothstep(40, 60, a)
    const lift = (0.036 * a - 0.00034 * a * a) * stall * (0.52 + 0.48 * s.open) * lerp(0.93, 1.035, fl) * lerp(0.985, 1.015, (j.form - 0.9) / 0.2) * (1 - 0.22 * s.r * s.r - 0.16 * s.p * s.p) * (1 - 0.5 * q) * (s.crashed ? 0.4 : 1)
    const drag = (0.21 + 0.0064 * a + 0.00018 * a * a) * (0.74 + 0.26 * s.open) * lerp(1.03, 0.97, fl) * (1 + 0.22 * s.r * s.r + 0.1 * s.p * s.p) * (1 + 0.4 * q) * (s.crashed ? 1.4 : 1)
    const beta = env.hill.landAngle(Math.max(0, s.x)) * 0.8
    const rx = s.vx + wh * Math.cos(beta), ry = s.vy - wh * Math.sin(beta)       // air-relative velocity
    const sp = Math.hypot(rx, ry), kf = 0.5 * env.rho * sp / mass
    s.vx += (-kf * drag * rx - kf * lift * ry) * dt
    s.vy += (-G - kf * drag * ry + kf * lift * rx) * dt
    s.x += s.vx * dt; s.y += s.vy * dt
    s.drift = clamp(s.drift + (s.r * 1.1 + wc * 0.12) * dt, -4, 4)
    s.v = Math.hypot(s.vx, s.vy)
    const dev = s.p * s.p + s.r * s.r + 0.08 * (s.pd * s.pd + s.rd * s.rd)
    if (s.t > 0.35 && s.mode === 'none') { s.devFlight += dev; s.devN++; s.devPeak = Math.max(s.devPeak, Math.sqrt(dev)) }
    s.hgt = s.y - env.hill.landY(s.x)
    if (s.hgt <= 0 && s.x > 0.5) touchdown(s, env, j)
    return
  }

  if (s.phase === 'outrun') {
    const ang = env.hill.landAngle(s.x), land = sk(skills.landing, 0, 1)
    const braking = s.x > env.hill.xU + 6 || s.crashed
    const mu = s.crashed ? 0.42 : env.mu + (braking ? 0.3 * smoothstep(0, 16, s.x - env.hill.xU) : 0)
    const a = G * Math.sin(ang) - mu * G * Math.cos(ang) - 0.5 * env.rho * 0.5 * s.v * s.v / mass
    s.v = Math.max(0, s.v + a * dt)
    s.x += s.v * Math.cos(ang) * dt
    s.y = env.hill.landY(s.x)
    s.vx = s.v * Math.cos(ang); s.vy = -s.v * Math.sin(ang)
    const danger = s.x < env.hill.xU
    if (!s.crashed) {
      const tele = s.mode === 'telemark' && s.telemark < 1.05 && !inp.high
      if (tele) s.telemark += dt
      const inst = danger ? (tele ? lerp(4.6, 2.6, land) : lerp(3.2, 1.7, land)) : 0.2
      const dampK = danger ? 2.6 : 5
      s.pd += (inst * s.p - dampK * s.pd + uy * 7.5 - j.assist * 5 * s.p - (danger ? 0 : 6 * s.p)) * dt; s.p += s.pd * dt
      s.rd += (inst * s.r - dampK * s.rd + ux * 7.5 - j.assist * 5 * s.r - (danger ? 0 : 6 * s.r)) * dt; s.r += s.rd * dt
      s.devOut = Math.max(s.devOut, Math.hypot(s.p, s.r))
      if (Math.abs(s.p) > 1 || Math.abs(s.r) > 1) { s.crashed = true; s.crashWhere = s.t < 0.5 ? 'landing' : 'outrun' }
    }
    s.ext = Math.min(1, s.ext + dt * 1.2)
    if (s.v < 1.2 || s.x > env.hill.xEnd - 4) { s.phase = 'done'; s.v = 0 }
  }
}

function touchdown(s: JumpState, env: JumpEnv, j: JumperParams) {
  const ang = env.hill.landAngle(s.x), land = sk(j.skills.landing, 0, 1)
  const vt = s.vx * Math.cos(ang) - s.vy * Math.sin(ang)
  s.vn = Math.max(0, -(s.vx * Math.sin(ang) + s.vy * Math.cos(ang)))
  s.distance = Math.round((env.hill.landDist(s.x) - 0.1) * 2) / 2
  s.y = env.hill.landY(s.x); s.hgt = 0
  // set too late: there is no time for the split step any more, the landing becomes parallel
  if (s.mode === 'telemark' && s.prep < TELEMARK_TIME * 0.6) s.mode = 'parallel'
  const T = s.mode === 'telemark' ? TELEMARK_TIME : PARALLEL_TIME
  s.landErr = s.mode === 'none' ? 1.6 : s.prep < T ? (T - s.prep) / T : clamp((s.prep - T - 0.3) / 0.7, 0, 1.2)
  // the impact becomes a balance impulse the athlete has to ride out
  const rng = makeRng(hashSeed(env.seed, 'land'))
  const hard = (feltImpact(s.vn, env.hill.spec) / 4.4) ** 2
  const imp = hard * (0.5 + 2.7 * s.landErr) * lerp(5.0, 2.6, land) * (s.mode === 'telemark' ? 1.12 : 0.8)
  const dir = rng.range(-1, 1)
  s.pd = s.pd * 0.4 + imp * (rng.chance(0.5) ? 1 : -1) * Math.sqrt(1 - dir * dir * 0.8) * 0.95
  s.rd = s.rd * 0.4 + imp * dir * 1.1
  s.p *= 0.75; s.r *= 0.85
  if (s.crashed || s.landErr > 1.5 && hard > 0.7) { s.crashed = true; s.crashWhere ||= 'landing' }
  s.v = vt * (1 - 0.02 * hard); s.phase = 'outrun'; s.t = 0; s.telemark = 0; s.devOut = Math.hypot(s.p, s.r); s.ext = 0.35
}

/** Time until ground contact if nothing changes. Used by the opponents and by the optional landing cue. */
export function timeToGround(s: JumpState, hill: Hill): number {
  let x = s.x, y = s.y, t = 0
  const vy = s.vy
  while (t < 3) { t += 0.02; x += s.vx * 0.02; y += (vy - 1.6 * t) * 0.02; if (y <= hill.landY(x)) return t }
  return 3
}

// ---- opponents ---------------------------------------------------------------------------------
export interface JumpPilot { control(s: JumpState): JumpInput }

/** Closed loop controller with human limits: reaction noise, timing spread, wrong landing calls. */
export function makePilot(env: JumpEnv, j: JumperParams, rng: Rng, pressure = 0): JumpPilot {
  const { skills } = j
  const calm = sk(skills.consistency, 1.45, 0.72) * (1 + pressure * sk(skills.mental, 0.5, 0.02))
  const tErr = rng.gauss(0, sk(skills.jumpTech, 0.075, 0.02) * calm)
  // now and then an athlete misreads the height above the slope and sets the landing too late
  const lErr = rng.gauss(0.06, sk(skills.landing, 0.16, 0.05) * calm) - (rng.chance(sk(skills.landing, 0.16, 0.035) * calm) ? rng.range(0.22, 0.5) : 0)
  const gain = sk((skills.flight + skills.jumpTech) / 2, 0.75, 1.25), sway = sk(skills.flight, 0.4, 0.12) * calm
  const f1 = rng.range(0.6, 1.4), f2 = rng.range(0.6, 1.4), a1 = rng.range(0, 6), a2 = rng.range(0, 6)
  const telemarkNerve = sk(skills.landing, 4.9, 6.2) * rng.range(0.9, 1.05)
  let land: LandMode = 'none', shock = 0
  const react = sk(skills.landing, 0.34, 0.16) * calm
  return {
    control(s) {
      if (s.phase === 'outrun' && s.t < react) shock = Math.max(0, 1 - s.t / react); else shock = 0
      const n1 = Math.sin(s.clock * f1 * 5 + a1) * sway, n2 = Math.sin(s.clock * f2 * 5 + a2) * sway
      const y = clamp(-(1.6 * s.p + 0.75 * s.pd) * gain + n1 + (s.phase === 'flight' ? 0.05 : 0), -1, 1) * (1 - 0.85 * shock)
      const x = clamp(-(1.6 * s.r + 0.75 * s.rd) * gain + n2, -1, 1) * (1 - 0.85 * shock)
      let jump = false
      if (s.phase === 'inrun') jump = s.dist / Math.max(1, s.v) <= TAKEOFF_TIME + tErr
      if (s.phase === 'flight' && land === 'none' && s.t > 1) {
        const ttg = timeToGround(s, env.hill)
        if (ttg < TELEMARK_TIME + 0.12 + lErr) {
          const ang = env.hill.landAngle(s.x + s.vx * ttg), vn = s.vx * Math.sin(ang) * -1 + -(s.vy - 3 * ttg) * Math.cos(ang)
          land = feltImpact(vn, env.hill.spec) > telemarkNerve || Math.hypot(s.p, s.r) > 0.7 ? 'parallel' : 'telemark'
        }
      }
      return { x, y, jump, land }
    },
  }
}

export function runJump(env: JumpEnv, j: JumperParams, pilot: JumpPilot): JumpState {
  const s = newJump(env)
  startJump(s)
  for (let i = 0; i < 120 * 40 && s.phase !== 'done'; i++) stepJump(s, quantJump(pilot.control(s)), env, j)
  return s
}
