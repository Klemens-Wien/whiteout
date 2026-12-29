/**
 * Pose description in the athlete frame: origin on the snow between the bindings, +z forward, +y up, +x to the
 * athlete's left. Limbs are described by end-effector targets, the rig solves them with two-bone IK, so skis and
 * poles always stay where the animation puts them.
 */
export interface SidePose {
  hx: number; hy: number; hz: number          // wrist
  ex: number; ey: number; ez: number          // direction the elbow points to
  tx: number; ty: number; tz: number          // pole tip
  fx: number; fy: number; fz: number          // ski (binding) position
  kp: number; ky: number; kr: number          // ski pitch (tip up +), yaw (tip outward +), roll (inside edge +)
  heel: number                                // heel lift, rad
  kx: number                                  // knee points outward
}
export interface Pose {
  px: number; py: number; pz: number; pp: number; pw: number; pr: number   // pelvis position, pitch forward, yaw, roll
  sp: number; sw: number; sr: number          // spine flexion, twist, side bend
  hp: number; hw: number                      // head pitch (down +) and yaw relative to the athlete frame
  L: SidePose; R: SidePose
}
const side = (o: Partial<SidePose>): SidePose => ({ hx: 0.3, hy: 0.95, hz: 0.1, ex: 0.4, ey: -0.1, ez: -1, tx: 0.35, ty: 0, tz: -0.5, fx: 0.1, fy: 0, fz: 0, kp: 0, ky: 0, kr: 0, heel: 0, kx: 0.08, ...o })
type Sym = Partial<Omit<Pose, 'L' | 'R'>> & { both?: Partial<SidePose>; L?: Partial<SidePose>; R?: Partial<SidePose> }
export const pose = (o: Sym): Pose => {
  const { both, L, R, ...rest } = o
  return { px: 0, py: 0.92, pz: 0, pp: 0, pw: 0, pr: 0, sp: 0.1, sw: 0, sr: 0, hp: 0, hw: 0, ...rest, L: side({ ...both, ...L }), R: side({ ...both, ...R }) }
}
const SK = Object.keys(side({})) as (keyof SidePose)[]
const PK = ['px', 'py', 'pz', 'pp', 'pw', 'pr', 'sp', 'sw', 'sr', 'hp', 'hw'] as const
export function blend(out: Pose, a: Pose, b: Pose, t: number): Pose {
  for (const k of PK) out[k] = a[k] + (b[k] - a[k]) * t
  for (const k of SK) { out.L[k] = a.L[k] + (b.L[k] - a.L[k]) * t; out.R[k] = a.R[k] + (b.R[k] - a.R[k]) * t }
  return out
}
export const copyPose = (out: Pose, a: Pose) => blend(out, a, a, 0)
export const mix = (a: Pose, b: Pose, t: number) => blend(pose({}), a, b, t < 0 ? 0 : t > 1 ? 1 : t)

const S = Math.sin, C = Math.cos, TAU = Math.PI * 2
const cl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const sm = (a: number, b: number, v: number) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const lp = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => sm(0, 1, t)

// ---- ski jumping -------------------------------------------------------------------------------
export const GATE = pose({ py: 0.52, pz: -0.2, pp: 0.35, sp: 0.35, hp: -0.1, both: { hx: 0.34, hy: 0.5, hz: -0.2, ex: 0.6, ey: 0.1, ez: -0.6, fx: 0.15, fz: 0.12, kx: 0.05 } })
export const INRUN = pose({ py: 0.585, pz: -0.24, pp: 1.02, sp: 0.42, hp: 0.02, both: { hx: 0.235, hy: 0.66, hz: -0.52, ex: 0.5, ey: 0.75, ez: 0.1, fx: 0.15, kx: 0.03 } })
export const PUSH = pose({ py: 0.915, pz: 0.16, pp: 0.62, sp: 0.2, hp: -0.12, both: { hx: 0.26, hy: 0.88, hz: -0.3, ex: 0.4, ey: 0.3, ez: -0.8, fx: 0.15, heel: 0.2 } })
/** Flight, given in the ski frame (x-z plane = ski plane). lean: + more forward, open: V 0..1 */
export function flight(open: number, lean: number, roll: number, t: number): Pose {
  const a = 0.62 - 0.17 * open - lean * 0.13, L = 1.0, br = S(t * 3.1) * 0.006
  const hipY = 0.07 + L * S(a), hipZ = -0.06 + L * C(a)
  const p = pose({
    px: -roll * 0.05, py: hipY, pz: hipZ, pp: Math.PI / 2 - a + 0.05, sp: 0.14 + 0.05 * lean, hp: 0.3, pr: roll * 0.16, sr: -roll * 0.12,
    both: {
      hx: 0.33, hy: hipY + 0.02 + br - 0.06 * S(a), hz: hipZ - 0.05, ex: 0.9, ey: 0.35, ez: 0.1,
      fx: lp(0.13, 0.31, open), ky: 0.255 * open, kr: -0.3 * open, kp: 0.0, heel: 0.5 + 0.1 * open - a * 0.3, kx: 0.0,
    },
  })
  p.L.hy += roll * 0.16; p.R.hy -= roll * 0.16; p.L.hx += Math.abs(roll) * 0.12; p.R.hx += Math.abs(roll) * 0.12
  return p
}
export const REACH = pose({ py: 0.84, pz: -0.02, pp: 0.36, sp: 0.18, hp: 0.05, both: { hx: 0.62, hy: 1.0, hz: 0.12, ex: 0.1, ey: -0.2, ez: -1, fx: 0.12, kp: 0.05 } })
export function telemark(depth: number, r: number, p: number): Pose {
  const q = pose({
    px: -r * 0.12, py: 0.69 - depth * 0.1, pz: -0.03 + p * 0.1, pp: 0.12 + p * 0.3, sp: 0.1, pr: r * 0.2, sr: -r * 0.35, hp: 0.02,
    both: { hx: 0.79, hy: 1.12, hz: 0.02, ex: 0.05, ey: -0.6, ez: -0.6 },
    L: { fx: 0.055, fz: 0.36, heel: 0, kx: 0.02 }, R: { fx: 0.055, fz: -0.34, heel: 0.86, kx: 0 },
  })
  q.L.hy += r * 0.42; q.R.hy -= r * 0.42
  return q
}
export function squat(depth: number, r: number, p: number): Pose {
  const q = pose({ px: -r * 0.12, py: 0.74 - depth * 0.2, pz: -0.1 + p * 0.1, pp: 0.5 + p * 0.3, sp: 0.35, pr: r * 0.2, hp: -0.05, both: { hx: 0.6, hy: 0.9, hz: 0.3, ex: 0.4, ey: -0.3, ez: -0.8, fx: 0.15 } })
  q.L.hy += r * 0.4; q.R.hy -= r * 0.4
  return q
}
export const OUTRUN = pose({ py: 0.845, pz: -0.02, pp: 0.2, sp: 0.14, hp: 0, both: { hx: 0.4, hy: 0.88, hz: 0.18, ex: 0.7, ey: -0.1, ez: -0.8, fx: 0.16 } })
export const PLOW = pose({ py: 0.75, pz: -0.1, pp: 0.32, sp: 0.2, hp: -0.02, both: { hx: 0.46, hy: 0.86, hz: 0.26, ex: 0.7, ey: -0.1, ez: -0.8, fx: 0.34, fz: 0.06, ky: -0.32, kr: 0.3 } })
export const CHEER = (t: number) => { const b = S(t * 7) * 0.05; return pose({ py: 1.03 + b * 0.4, sp: -0.08, hp: -0.25, both: { hx: 0.42, hy: 1.75 + b, hz: 0.12, ex: 0.9, ey: -0.2, ez: -0.3, tx: 0.7, ty: 2.6, tz: 0.4, fx: 0.16 } }) }

// ---- standing / menu ------------------------------------------------------------------------------
export function stand(t: number, holdSkis = false): Pose {
  const b = S(t * 1.3) * 0.004, s = S(t * 0.45)
  const p = pose({ px: 0.022 * s, py: 1.045 + b, pz: -0.02, pp: -0.02, pr: 0.025 * s, sp: -0.02 + b * 2, sw: 0.03 * s, sr: -0.035 * s, hp: 0.0 + 0.03 * S(t * 0.7), hw: 0.14 * S(t * 0.31), both: { hx: 0.285, hy: 0.965, hz: 0.1, ex: 0.7, ey: -0.1, ez: -0.8, tx: 0.42, ty: 0.02, tz: 0.42, fx: 0.12, kx: 0.05 }, R: { hx: 0.295, hz: 0.07, fz: 0.02 } })
  if (holdSkis) { p.R.hx = 0.3; p.R.hy = 1.16; p.R.hz = 0.22; p.R.ex = 0.9; p.R.ey = -0.5; p.R.ez = -0.3 }
  return p
}

/** At ease for a portrait: weight on one leg, poles planted loosely, chest turned to the camera. */
export function rest(t: number): Pose {
  const b = S(t * 1.3) * 0.004, s = S(t * 0.4)
  return pose({ px: 0.045 + 0.012 * s, py: 1.035 + b, pz: -0.02, pp: -0.02, pr: 0.06, pw: -0.08, sp: -0.03 + b * 2, sw: 0.1 + 0.02 * s, sr: -0.1, hp: 0.02 + 0.03 * S(t * 0.6), hw: 0.12 + 0.12 * S(t * 0.29),
    L: { hx: 0.27, hy: 0.98, hz: 0.13, ex: 0.45, ey: -0.1, ez: -0.9, tx: 0.34, tz: 0.36, fx: 0.1, kx: 0.03 }, R: { hx: 0.235, hy: 0.955, hz: 0.09, ex: 0.4, ey: -0.1, ez: -0.9, tx: 0.3, tz: 0.3, fx: 0.17, fz: 0.13, ky: 0.24, kx: 0.1 } })
}

/** Walking on foot, one cycle = two steps of `stride` metres each. */
export function walk(cycle: number, stride = 0.62): Pose {
  const p = pose({ py: 0.985 + 0.018 * C(cycle * 2 * TAU), pz: 0, pp: 0.04, sp: 0.02, pw: 0.07 * S(cycle * TAU), sw: -0.13 * S(cycle * TAU), px: 0.02 * C(cycle * TAU), hp: 0.03 })
  for (const [s, k] of [[p.L, 0], [p.R, 0.5]] as const) {
    const u = (((cycle + k) % 1) + 1) % 1, down = u < 0.6, q = down ? u / 0.6 : (u - 0.6) / 0.4, e = q * q * (3 - 2 * q), swing = S((cycle + k) * TAU + 1.2)
    s.fx = 0.085; s.fz = down ? lp(stride / 2, -stride / 2, q) : lp(-stride / 2, stride / 2, e); s.fy = down ? 0 : 0.10 * S(q * Math.PI); s.heel = down ? 0.55 * sm(0.62, 1, q) : lp(0.55, 0, e); s.kx = 0.03
    s.hx = 0.27; s.hy = 0.93 + 0.03 * Math.abs(swing); s.hz = 0.06 - 0.23 * swing; s.ex = 0.35; s.ey = -0.1; s.ez = -1
  }
  return p
}
export const WAVE = (t: number) => { const p = stand(t), w = S(t * 7.5); p.R.hx = 0.42 + 0.10 * w; p.R.hy = 1.72; p.R.hz = 0.16; p.R.ex = 0.9; p.R.ey = -0.7; p.R.ez = -0.1; p.sr -= 0.04; p.hw += 0.1; return p }
export const APPLAUD = (t: number) => { const p = stand(t), c = Math.abs(S(t * 8.5)) ** 0.8 * 0.11, beat = 0.012 * S(t * 17); for (const s of [p.L, p.R]) { s.hx = 0.034 + c; s.hy = 1.27 + beat; s.hz = 0.33; s.ex = 0.5; s.ey = -1; s.ez = -0.35; s.tx = s.hx + 0.05; s.ty = s.hy - 1; s.tz = s.hz + 0.55 } p.hp -= beat; p.sp += 0.03; return p }
/** Fist and shout after a good jump or a win. */
export const FIST = (t: number) => { const p = stand(t), k = S(t * 9) * 0.05; p.L.hx = 0.3; p.L.hy = 1.5 + k; p.L.hz = 0.3; p.L.ex = 0.8; p.L.ey = -0.8; p.L.ez = 0; p.py -= 0.03; p.sp = 0.06 - k; p.pp = 0.06; return p }

// ---- cross-country -----------------------------------------------------------------------------------
/** One skating leg over its cycle u (0 = ski touches down below the body). */
function skate(s: SidePose, u: number, wide: number, yaw: number, lift: number, back: number) {
  const con = 0.6
  if (u < con) {
    const q = u / con
    s.fx = lp(0.05, wide, q ** 1.35); s.fz = lp(0.12, -back, q); s.fy = 0
    s.ky = yaw; s.kr = lp(-0.02, 0.36, sm(0.35, 1, q)); s.kp = 0; s.heel = 0.42 * sm(0.72, 1, q); s.kx = 0.06
  } else {
    const q = (u - con) / (1 - con), e = q * q * (3 - 2 * q)
    s.fx = lp(wide, 0.05, e); s.fz = lp(-back, 0.12, e) - 0.12 * S(q * Math.PI); s.fy = lift * S(q * Math.PI) ** 0.8
    s.ky = lp(yaw, yaw * 0.9, q) + 0.06 * S(q * Math.PI); s.kr = lp(0.36, -0.02, q); s.kp = -0.22 * S(q * Math.PI) * (1 - 0.4 * q); s.heel = lp(0.42, 0, q) + 0.32 * S(q * Math.PI); s.kx = 0.1
  }
}
/** Double pole stroke, w 0..1: plant at 0, release at `con`, recovery afterwards. */
function poling(s: SidePose, w: number, con: number, reach: number, amp: number, v: number) {
  if (w < con) {
    const q = w / con, e = S(q * Math.PI * 0.5)
    s.hx = lp(0.2, 0.3, q); s.hy = lp(1.36, 0.8, e) - (1 - amp) * 0.02; s.hz = lp(0.4 + reach, -0.36 * amp, q ** 0.9)
    s.ex = 0.75; s.ey = -0.25; s.ez = -0.65
    s.tx = 0.36; s.ty = 0; s.tz = lp(0.2, -0.95 - v * 0.02, q ** 0.95)
  } else {
    const q = (w - con) / (1 - con), e = q * q * (3 - 2 * q)
    s.hx = lp(0.3, 0.2, e) + 0.05 * S(q * Math.PI); s.hy = lp(0.8, 1.36, e) - 0.1 * S(q * Math.PI); s.hz = lp(-0.36 * amp, 0.4 + reach, e)
    s.ex = 0.7; s.ey = -0.5; s.ez = -0.6
    s.tx = 0.38; s.ty = lp(0.04, 0.12, S(q * Math.PI)) + 0.3 * S(q * Math.PI) * (1 - q); s.tz = lp(-1.05, 0.2, e ** 1.3)
  }
}
const frac = (v: number) => v - Math.floor(v)
/** cycle: 0..1 over left + right push. */
export function skateV2(cycle: number, power: number, v: number): Pose {
  const p = pose({}), th = frac(cycle), beat = frac(th * 2)
  const wide = 0.4 + 0.08 * power, yaw = 0.17
  skate(p.L, th, wide, yaw, 0.13, 0.2); skate(p.R, frac(th + 0.5), wide, yaw, 0.13, 0.2)
  const w = frac(beat + 0.62)
  poling(p.L, w, 0.42, 0.06, 0.9, v); poling(p.R, w, 0.42, 0.06, 0.9, v)
  const crunch = S(cl(w / 0.42) * Math.PI) * (w < 0.42 ? 1 : 0) + (w >= 0.42 ? 0 : 0)
  p.px = 0.115 * S((th - 0.03) * TAU); p.py = 0.8 + 0.05 * C((beat - 0.28) * TAU) - 0.04 * power; p.pz = -0.05
  p.pr = 0.07 * S((th - 0.05) * TAU); p.pw = 0.1 * C((th + 0.1) * TAU)
  p.pp = 0.3 + 0.16 * crunch + 0.06 * power; p.sp = 0.24 + 0.3 * crunch; p.sr = -0.06 * S(th * TAU); p.sw = -p.pw * 0.9; p.hp = 0.04 + 0.1 * crunch
  return p
}
/** Offset skate for climbs: one poling action per cycle, wide V, high frequency. */
export function skateV1(cycle: number, power: number, grade: number): Pose {
  const p = pose({}), th = frac(cycle), g = cl(grade / 0.12), yaw = lp(0.27, 0.46, g), wide = lp(0.4, 0.34, g)
  skate(p.L, th, wide, yaw, 0.11, 0.22); skate(p.R, frac(th + 0.5), wide, yaw, 0.11, 0.22)
  const w = frac(th + 0.93)
  poling(p.L, w, 0.46, 0.0, 0.62, 3); poling(p.R, frac(w + 0.05), 0.46, -0.1, 0.62, 3); p.L.hy += 0.06; p.R.hy -= 0.1
  const crunch = w < 0.46 ? S((w / 0.46) * Math.PI) : 0
  p.px = 0.085 * S((th - 0.02) * TAU); p.py = 0.79 + 0.035 * C((frac(th * 2) - 0.3) * TAU) - 0.03 * power; p.pz = 0.02
  p.pr = 0.1 * S((th - 0.03) * TAU); p.pw = 0.13 * C((th + 0.08) * TAU); p.pp = 0.4 + 0.12 * crunch + 0.1 * g; p.sp = 0.26 + 0.18 * crunch; p.sr = -0.09 * S(th * TAU); p.sw = -p.pw; p.hp = 0.06
  return p
}
export function doublePole(cycle: number, power: number, v: number): Pose {
  const w = frac(cycle * 2), p = pose({}), con = 0.44
  poling(p.L, w, con, 0.1, 1, v); poling(p.R, w, con, 0.1, 1, v)
  const crunch = w < con ? S(cl(w / con) * Math.PI * 0.62) / 0.93 : 1 - sm(0, 0.75, (w - con) / (1 - con))
  p.py = 0.9 - 0.13 * crunch; p.pz = 0.05 - 0.17 * crunch; p.pp = 0.24 + 0.5 * crunch; p.sp = 0.14 + 0.5 * crunch * (0.85 + 0.15 * power); p.hp = 0.06 + 0.3 * crunch
  p.L.fx = p.R.fx = 0.1; p.L.heel = p.R.heel = 0.16 * (1 - crunch)
  return p
}
export function tuck(t: number, bump = 0): Pose {
  const j = S(t * 11) * 0.006 + bump
  return pose({ py: 0.57 + j, pz: -0.21, pp: 0.94, sp: 0.42, hp: 0.03, both: { hx: 0.13, hy: 0.76 + j, hz: 0.42, ex: 0.7, ey: -0.6, ez: -0.2, tx: 0.3, ty: 0.55, tz: -0.95, fx: 0.13 } })
}
export function glide(t: number): Pose {
  const j = S(t * 6) * 0.006
  return pose({ py: 0.77 + j, pz: -0.09, pp: 0.4, sp: 0.26, hp: 0, both: { hx: 0.3, hy: 0.88, hz: 0.24, ex: 0.7, ey: -0.3, ez: -0.7, tx: 0.42, ty: 0.12, tz: -0.95, fx: 0.13 } })
}
export function cornerStep(cycle: number, dir: number): Pose {           // step turn, dir + = left
  const p = glide(cycle * 5), u = frac(cycle * 2), l = S(u * Math.PI)
  const inn = dir > 0 ? p.L : p.R, out = dir > 0 ? p.R : p.L
  inn.fy = 0.07 * l; inn.ky = 0.2 * l; inn.fx = 0.12 + 0.14 * u; out.fx = 0.12 + 0.16 * (1 - u); out.kr = 0.22; inn.kr = -0.2
  p.pr = -dir * 0.05; p.py = 0.72; p.hw = dir * 0.25
  return p
}
export const START = pose({ py: 0.79, pz: -0.02, pp: 0.46, sp: 0.26, hp: -0.06, both: { hx: 0.25, hy: 1.1, hz: 0.42, ex: 0.75, ey: -0.3, ez: -0.6, tx: 0.36, ty: 0, tz: 0.36, fx: 0.13 } })
export const SPENT = (t: number) => { const b = S(t * 5.2) * 0.02; return pose({ py: 0.77 + b * 0.4, pz: -0.12, pp: 0.74, sp: 0.5 + b, hp: 0.75, both: { hx: 0.18, hy: 0.62, hz: 0.12, ex: 0.9, ey: 0.1, ez: 0, tx: 0.45, ty: 0.02, tz: 0.7, fx: 0.17 } }) }
export function tumble(t: number): Pose {
  const a = S(t * 7.3), b = S(t * 9.1 + 1), c = S(t * 6.1 + 2)
  return pose({ py: 0.36, pz: 0, pp: 0.5 + a * 0.3, sp: 0.5 + b * 0.25, sr: c * 0.3, sw: a * 0.3, hp: 0.4, L: { hx: 0.55 + a * 0.2, hy: 0.6 + b * 0.35, hz: 0.3 * c, fx: 0.3 + 0.1 * b, fy: 0.2 + 0.15 * a, fz: 0.35, kp: 0.5 * a, ky: 0.4 * b, tx: 0.9, ty: 0.3, tz: -0.4 }, R: { hx: 0.5 + b * 0.2, hy: 0.55 + c * 0.35, hz: 0.3 * a, fx: 0.32 + 0.1 * c, fy: 0.16 + 0.15 * b, fz: -0.25, kp: -0.4 * c, ky: 0.3 * a, tx: 0.9, ty: 0.25, tz: -0.5 } })
}
