import { ACTIONS, type Action, type Bindings } from './actions.ts'

export interface PadTuning { dead: number; sens: number }
export interface PadState { connected: boolean; x: number; y: number; look: number; down: Set<Action>; buttons: Set<number> }
const IDLE: PadState = { connected: false, x: 0, y: 0, look: 0, down: new Set(), buttons: new Set() }
const PRESSED = 0.35

/** Dead zone and a soft curve, so that small corrections stay small. */
export function shape(value: number, tuning: PadTuning): number {
  const size = Math.abs(value)
  if (size <= tuning.dead) return 0
  const travel = Math.min(1, (size - tuning.dead) / (1 - tuning.dead))
  return Math.sign(value) * Math.min(1, travel ** 1.35 * tuning.sens)
}

export const activePad = (): Gamepad | null => (typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].find((pad) => pad?.connected && pad.buttons.length >= 8) ?? null : null)

export function readPad(bindings: Bindings<number>, tuning: PadTuning): PadState {
  const pad = activePad()
  if (!pad) return IDLE
  const buttons = new Set<number>()
  pad.buttons.forEach((button, index) => { if (button.pressed || button.value > PRESSED) buttons.add(index) })
  const down = new Set(ACTIONS.filter((action) => bindings[action].some((index) => buttons.has(index))))
  return { connected: true, x: shape(pad.axes[0] ?? 0, tuning), y: -shape(pad.axes[1] ?? 0, tuning), look: shape(pad.axes[2] ?? 0, tuning), down, buttons }
}
