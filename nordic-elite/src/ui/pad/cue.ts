import type { JumpHud, JumpPlay } from '../../game/JumpPlay.ts'
import type { RaceHud, RacePlay } from '../../game/RacePlay.ts'
import type { PushQuality } from '../../sim/stroke.ts'
import type { GlyphName } from './glyphs.tsx'
import type { PieceId } from './layout.ts'

/** What a button shows: how close the right moment is, what it does now, and how the last use was. */
export interface ButtonView {
  glyph: GlyphName; label: string; note: string
  /** Share of the ring around the button. */
  fill: number
  tone: 'neutral' | 'go' | 'warn' | 'bad'
  on: boolean; dim: boolean; visible: boolean; mirrored: boolean
}
export const buttonOf = (part: Partial<ButtonView>): ButtonView => ({ glyph: 'poles', label: '', note: '', fill: 0, tone: 'neutral', on: false, dim: false, visible: true, mirrored: false, ...part })

const VERDICT: Record<PushQuality, string> = { none: '', perfect: 'perfekt', good: 'gut', off: 'unruhig', hasty: 'zu hastig' }
const POLE_VERDICT: Record<PushQuality, string> = { none: '', perfect: 'perfekt', good: 'gut', off: 'zu spät', hasty: 'zu früh' }
const VERDICT_TIME = 0.6
export const CUE_TIME = 1.4
const READY_TIME = 0.09
const LOW_RESERVE = 0.16
export const EFFORT_NAME = ['Locker', 'Renntempo', 'Hart', 'Sprint'] as const
export const effortIndex = (effort: number) => (effort < 0.42 ? 0 : effort < 0.67 ? 1 : effort < 0.9 ? 2 : 3)

/** 0 = far away, 1 = now. */
export const closeness = (seconds: number) => Math.max(0, Math.min(1, 1 - seconds / CUE_TIME))

function inrunView(h: JumpHud): ButtonView {
  const ready = h.eta < READY_TIME, near = h.eta < CUE_TIME, tone = ready ? 'go' as const : 'neutral' as const
  if (!h.release) return buttonOf({ glyph: 'jump', label: 'Absprung', note: near ? 'gleich' : '', fill: closeness(h.eta), tone })
  if (!h.down) return buttonOf({ glyph: 'hold', label: 'Hocke', note: 'halten', tone: 'warn', fill: closeness(h.eta) })
  return buttonOf({ glyph: near ? 'jump' : 'hold', label: near ? 'Absprung' : 'Hocke', note: near ? 'loslassen' : 'gut so', fill: closeness(h.eta), tone, on: true })
}
function jumpPush(play: JumpPlay): ButtonView {
  const h = play.hud
  if (h.coached && h.stage === 'ready') return buttonOf({ glyph: 'go', label: 'Los', note: 'jetzt', fill: 1, tone: 'go' })
  if (h.stage === 'intro' || h.stage === 'ready') return buttonOf({ glyph: 'go', label: 'Abfahrt', note: h.light === 2 ? 'jetzt' : 'warten', fill: h.light === 2 ? 1 : 0, tone: h.light === 2 ? 'go' : 'neutral', dim: h.light !== 2 })
  if (h.stage !== 'run' || h.phase === 'done') return buttonOf({ visible: false })
  if (h.phase === 'inrun') return inrunView(h)
  if (h.phase === 'outrun') return buttonOf({ glyph: 'telemark', label: 'Halten', note: 'Telemark', on: h.down, visible: h.mode === 'telemark' && !!play.setup.intent?.holdLanding })
  if (h.mode !== 'none') return buttonOf({ glyph: h.mode, label: h.mode === 'telemark' ? 'Telemark' : 'Parallel', note: 'gesetzt', fill: 1, tone: 'go' })
  return buttonOf({ glyph: 'telemark', label: 'Telemark', note: h.ttg < CUE_TIME ? 'gleich' : '', fill: closeness(h.ttg), tone: h.ttg < 0.12 ? 'go' : 'neutral' })
}

function beatFill(h: RaceHud): { fill: number; ready: boolean } {
  if (h.scheme === 'beat') { const distance = Math.min(h.beat, 1 - h.beat); return { fill: 1 - distance * 2, ready: distance < 0.12 } }
  return { fill: h.beat, ready: h.beat > (h.scheme === 'poles' ? 0.9 : 0.86) }
}
const freshVerdict = (play: RacePlay): PushQuality => (play.race.t - play.hud.tapAt < VERDICT_TIME ? play.hud.tap as PushQuality : 'none')
function racePush(play: RacePlay): ButtonView {
  const h = play.hud, poles = h.scheme === 'poles', label = poles ? 'Stockeinsatz' : 'Abstoß'
  if (h.tuckable && !poles) return buttonOf({ glyph: 'tuck', label: 'Hocke', note: 'halten', fill: 1 })
  if (!h.beatOn) return buttonOf({ label, note: h.tuckable || h.edge ? 'Pause' : h.scheme === 'load' ? 'laden' : 'tippen', dim: h.tuckable || h.edge })
  const { fill, ready } = beatFill(h), verdict = freshVerdict(play), bad = verdict === 'off' || verdict === 'hasty'
  const note = (poles ? POLE_VERDICT : VERDICT)[verdict] || (poles ? (h.combo > 2 ? `Takt ${h.combo}` : 'im Takt') : EFFORT_NAME[effortIndex(h.effort)]!)
  return buttonOf({ label: h.scheme === 'load' && play.input.push ? 'Loslassen' : label, note, fill, tone: bad ? 'bad' : ready || verdict === 'perfect' ? 'go' : 'neutral', on: play.input.push })
}
function raceView(id: PieceId, play: RacePlay): ButtonView {
  const h = play.hud
  if (id === 'push') return racePush(play)
  if (id === 'fast') return h.tuckable ? buttonOf({ glyph: 'tuck', label: 'Hocke', on: play.input.tuck, tone: 'go', fill: play.input.tuck ? 0 : 1 }) : buttonOf({ glyph: 'fast', label: 'Beschleunigen', on: h.level === 2, dim: h.exhausted })
  if (id === 'sprint') return buttonOf({ glyph: 'sprint', label: 'Sprint', on: h.level === 3, fill: h.reserve, tone: h.reserve < LOW_RESERVE ? 'bad' : 'neutral', dim: h.exhausted || h.reserve < 0.05 })
  if (id === 'curve') { const need = Math.abs(h.bend); return buttonOf({ glyph: 'curve', label: 'Kurve', on: h.edge, fill: need, tone: h.skid > 0.25 ? 'bad' : need > 0.3 ? 'warn' : 'neutral', mirrored: h.bend < 0 }) }
  return buttonOf({ glyph: 'brake', label: 'Bremse', on: play.input.brake })
}
export function buttonView(id: PieceId, jump: JumpPlay | null, race: RacePlay | null): ButtonView | null {
  if (race) return raceView(id, race)
  if (!jump) return null
  if (id === 'second') return buttonOf({ glyph: 'parallel', label: 'Parallel', visible: jump.hud.stage === 'run' && jump.hud.phase === 'flight' && jump.hud.mode === 'none' })
  return jumpPush(jump)
}
/** One line about the last pole plant or the state of the skier, for the display at the top. */
export function raceNote(play: RacePlay): { text: string; tone: ButtonView['tone'] } {
  const h = play.hud, verdict = freshVerdict(play), names = h.scheme === 'poles' ? POLE_VERDICT : VERDICT
  if (h.exhausted) return { text: 'Einbruch, Tempo raus', tone: 'bad' }
  if (h.off) return { text: 'Neben der Spur', tone: 'bad' }
  if (h.skid > 0.3) return { text: h.scheme === 'poles' && !h.edge ? 'Ski rutschen, Kurve halten' : 'Ski rutschen', tone: 'bad' }
  if (verdict !== 'none') return { text: verdict === 'perfect' && h.combo > 2 ? `perfekt, Takt ${h.combo}` : names[verdict], tone: verdict === 'perfect' || verdict === 'good' ? 'go' : 'warn' }
  if (Math.abs(h.bend) > 0.4 && !h.edge) return { text: `Kurve ${h.bend > 0 ? 'links' : 'rechts'}`, tone: 'warn' }
  if (h.draft > 0.12) return { text: 'Windschatten', tone: 'go' }
  return { text: '', tone: 'neutral' }
}
