import type { JumpPlay } from '../../game/JumpPlay.ts'

/** Where to steer against a loss of balance: 0 deg = up, clockwise. */
export interface SteerHint { angle: number; strength: number; tone: 'go' | 'warn' | 'bad' }
const CALM: SteerHint = { angle: 0, strength: 0, tone: 'go' }
const NOTICE = 0.2, WARN = 0.32, DANGER = 0.62
/** A little forward lean carries further, so the hint aims at that. */
const IDEAL_LEAN = 0.08

export function steerHint(play: JumpPlay | null): SteerHint {
  if (!play || play.setup.control === 'ai' || play.hud.stage !== 'run' || play.hud.phase === 'done') return CALM
  const { p, r, phase } = play.hud, lean = p - (phase === 'flight' ? IDEAL_LEAN : 0), size = Math.hypot(lean, r)
  if (size < NOTICE) return CALM
  return { angle: (Math.atan2(-r, -lean) * 180) / Math.PI, strength: Math.min(1, (size - NOTICE) / 0.2), tone: size > DANGER ? 'bad' : size > WARN ? 'warn' : 'go' }
}
