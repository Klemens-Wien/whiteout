import { clamp01 } from '../../sim/math.ts'
import * as P from './pose.ts'
import type { Mood } from './face.ts'

/** Personal way of moving. All values are small offsets around the common technique. */
export interface Manner { arms: number; crouch: number; lean: number; roll: number; hand: number; head: number; width: number; rest: number; at: number }
/** The state of the moment: tired and work 0..1, wind = push of the air from the athlete's right to the left, -1..1. */
export interface Moment { t: number; tired: number; work: number; wind: number }

export function mannerOf(id: string): Manner {
  let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9; h ^= h >>> 13; return (h >>> 0) / 4294967296 }, any = () => next() * 2 - 1
  return { arms: any(), crouch: any(), lean: any(), roll: 0.8 + 0.5 * next(), hand: any(), head: any(), width: any(), rest: next(), at: next() * 20 }
}

const S = Math.sin
/** Turns the common pose into the pose of this person in this state. Skis stay where the technique puts them. */
export function personal(base: P.Pose, m: Manner, { t, tired, work, wind }: Moment): P.Pose {
  const p = P.mix(base, base, 0), pant = S((t + m.at) * (3.4 + 3.2 * Math.max(tired, work))) * (0.006 + 0.022 * Math.max(tired, work * 0.6))
  p.py += m.crouch * 0.018 - tired * 0.034; p.pp += m.lean * 0.045 + tired * 0.07; p.pr = p.pr * (m.roll + tired * 0.45) - wind * 0.05; p.px *= 1 + tired * 0.22; p.px += wind * 0.02
  p.sp += -m.lean * 0.03 + tired * 0.12 + pant; p.sr += S((t + m.at) * 1.7) * tired * 0.05 + wind * 0.04; p.hp += m.head * 0.05 + tired * (0.13 + 0.10 * S((t + m.at) * 0.9)) - pant; p.hw += S((t + m.at) * 0.37) * 0.05
  for (const [s, sign] of [[p.L, 1], [p.R, -1]] as const) {
    s.hy += m.arms * 0.035 + sign * m.hand * 0.022 - tired * 0.045; s.hz += m.width * 0.025 - tired * Math.max(0, s.hz) * 0.16; s.hx += Math.max(-0.4, m.width) * 0.03 + tired * 0.02; s.ex += m.arms * 0.18; s.ey += tired * -0.12
  }
  return p
}
export const moodOf = (o: { tired: number; work: number; joy: number }): Mood => ({ joy: o.joy, effort: clamp01(o.work * 0.55 + o.tired * 0.7) * (1 - o.joy * 0.8), breath: clamp01(0.12 + Math.max(o.work * 0.75, o.tired)) })

/** Finish: how somebody recovers behind the line. Everybody has an own habit, the emptier the lower. */
export const LYING = (t: number) => { const b = S(t * 4.6) * 0.03; return P.pose({ py: 0.135, pz: -0.5, pp: -1.47 + b * 0.3, sp: 0.06 + b, hp: 0.12, L: { hx: 0.52, hy: 0.09, hz: -0.72, ex: 0.9, ey: 0.3, ez: 0.2, tx: 0.95, ty: 0.03, tz: 0.35, fx: 0.17, fz: 0.1, ky: 0.22, kx: 0.05 }, R: { hx: 0.17, hy: 0.33 + b * 0.5, hz: -0.72, ex: 1, ey: 0.1, ez: 0.1, tx: 0.7, ty: 0.03, tz: 0.35, fx: 0.24, fz: 0.02, ky: 0.38, kx: 0.12 } }) }
export const KNEELING = (t: number) => { const b = S(t * 5) * 0.025; return P.pose({ py: 0.52, pz: -0.36, pp: 0.95, sp: 0.44 + b, hp: 0.62, both: { hx: 0.25, hy: 0.09, hz: 0.42, ex: 0.9, ey: 0.2, ez: -0.4, tx: 0.5, ty: 0.02, tz: 1.1, fx: 0.17, fz: 0.02, heel: 0.2, kx: 0.16 } }) }
export const LEANING = (t: number) => { const b = S(t * 5) * 0.02; return P.pose({ py: 0.9, pz: -0.16, pp: 0.52, sp: 0.42 + b, hp: 0.5, both: { hx: 0.17, hy: 1.02, hz: 0.34, ex: 0.9, ey: -0.1, ez: -0.3, tx: 0.24, ty: 0, tz: 0.48, fx: 0.15 } }) }
/** Pose behind the line for somebody who finished `since` seconds ago. */
export function recover(m: Manner, tired: number, since: number, t: number): P.Pose {
  const low = m.rest * 0.55 + tired * 0.6, down = low > 0.78 ? LYING(t + m.at) : low > 0.6 ? KNEELING(t + m.at) : m.rest > 0.5 ? LEANING(t + m.at) : P.SPENT(t + m.at)
  const back = 9 + m.rest * 8; return since < back ? down : P.mix(down, P.stand(t + m.at), P.ease((since - back) / 2.2))
}
