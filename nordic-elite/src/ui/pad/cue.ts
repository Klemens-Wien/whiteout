import type { JumpHud, JumpPlay } from '../../game/JumpPlay.ts'
import type { RaceHud, RacePlay } from '../../game/RacePlay.ts'
import type { PushQuality } from '../../sim/stroke.ts'

/** What the push ring shows: how close the right moment is, what to do, and how the last push was. */
export interface PushCue { label: string; note: string; fill: number; ready: boolean; tone: 'neutral' | 'go' | 'bad'; visible: boolean }

const VERDICT: Record<PushQuality, string> = { none: '', perfect: 'perfekt', good: 'gut', off: 'unruhig', hasty: 'zu hastig' }
const VERDICT_TIME = 0.45
const CUE_TIME = 1.4
const READY_TIME = 0.09
export const EFFORT_NAME = ['Locker', 'Renntempo', 'Hart', 'Sprint'] as const
export const effortIndex = (effort: number) => (effort < 0.42 ? 0 : effort < 0.67 ? 1 : effort < 0.9 ? 2 : 3)

const share = (seconds: number) => Math.max(0, Math.min(1, 1 - seconds / CUE_TIME))
const cue = (part: Partial<PushCue>): PushCue => ({ label: '', note: '', fill: 0, ready: false, tone: 'neutral', visible: true, ...part })

function inrunLabel(h: JumpHud): string {
  if (!h.release) return 'Absprung'
  if (!h.down) return 'Halten'
  return h.eta < CUE_TIME ? 'Loslassen' : 'Gut so'
}
export function jumpCue(play: JumpPlay): PushCue {
  const h = play.hud
  if (h.stage === 'intro' || h.stage === 'ready') return cue({ label: 'Los', fill: h.light === 2 ? 1 : 0, ready: h.light === 2, tone: h.light === 2 ? 'go' : 'neutral' })
  if (h.stage !== 'run' || h.phase === 'outrun' || h.phase === 'done') return cue({ visible: false })
  if (h.phase === 'inrun') return cue({ label: inrunLabel(h), fill: share(h.eta), ready: h.eta < READY_TIME, tone: h.eta < READY_TIME ? 'go' : 'neutral' })
  if (h.mode !== 'none') return cue({ label: h.mode === 'telemark' ? 'Telemark' : 'Parallel', fill: 1, ready: true, tone: 'go' })
  return cue({ label: 'Telemark', fill: share(h.ttg), ready: h.ttg < 0.12, tone: h.ttg < 0.12 ? 'go' : 'neutral' })
}

function beatFill(h: RaceHud): { fill: number; ready: boolean } {
  if (h.scheme === 'beat') { const distance = Math.min(h.beat, 1 - h.beat); return { fill: 1 - distance * 2, ready: distance < 0.12 } }
  return { fill: h.beat, ready: h.beat > 0.86 }
}
export function raceCue(play: RacePlay): PushCue {
  const h = play.hud
  if (h.tuckable) return cue({ label: 'Hocke', note: 'halten', fill: 1 })
  if (!h.beatOn) return cue({ label: 'Abstoß', note: h.scheme === 'load' ? 'laden' : 'tippen' })
  const { fill, ready } = beatFill(h), fresh = play.race.t - h.tapAt < VERDICT_TIME, verdict = (fresh ? h.tap : 'none') as PushQuality
  const tone = verdict === 'off' || verdict === 'hasty' ? 'bad' : ready || verdict === 'perfect' ? 'go' : 'neutral'
  return cue({ label: h.scheme === 'load' && play.input.push ? 'Loslassen' : 'Abstoß', note: VERDICT[verdict] || EFFORT_NAME[effortIndex(h.effort)]!, fill, ready, tone })
}
