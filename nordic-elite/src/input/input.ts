import { DEFAULT_KEYS, DEFAULT_PAD, type Action, type Bindings } from './actions.ts'
import { PACES, type Controls } from './controls.ts'
import { EffortSwitch, paceState } from './effort.ts'
import { readPad, type PadState, type PadTuning } from './gamepad.ts'

/** One input state for keyboard, touch and gamepad. Scenes read it once per frame. */
export const controls: Controls = { x: 0, y: 0, a: false, b: false, c: false, d: false, pace: 0.5, look: 0 }
const UP = { a: false, b: false, c: false, d: false, hard: false, sprint: false }
export type TouchKey = keyof typeof UP
export const touch = { x: 0, y: 0, stick: false, look: 0, ...UP }
/** A press shorter than one frame must not get lost: it stays set until a simulation step has used it. */
export const latch = { ...UP }
export { paceState }
export const effort = new EffortSwitch()
export const config: { keys: Bindings<string>; pad: Bindings<number>; tuning: PadTuning; lookSens: number; ownEffort: boolean } = { keys: DEFAULT_KEYS, pad: DEFAULT_PAD, tuning: { dead: 0.12, sens: 1 }, lookSens: 1, ownEffort: true }

type Signal = 'camera' | 'pause'
let onSignal: ((signal: Signal) => void) | null = null
export const setSignalHandler = (handler: typeof onSignal) => { onSignal = handler }

const keys = new Set<string>()
let active = false, kx = 0, ky = 0
let padBefore = new Set<number>(), padActions = new Set<Action>()

function release() {
  keys.clear(); kx = ky = 0
  Object.assign(touch, { x: 0, y: 0, stick: false, look: 0, ...UP })
  consumeLatches()
}
export function consumeLatches() { Object.assign(latch, UP) }
/** While a scene is running the game keys do not scroll or activate focused buttons. */
export function setGameKeys(on: boolean) { active = on; release() }
export const isPlaying = () => active

function begin(action: Action) {
  if (action === 'push') latch.a = true
  if (action === 'second') latch.b = true
  if (action === 'brake') latch.c = true
  if (action === 'curve') latch.d = true
  if (action === 'sprint') latch.sprint = true
  if (action === 'faster') { if (config.ownEffort) latch.hard = true; else paceState.level = Math.min(PACES.length - 1, paceState.level + 1) }
  if (action === 'slower') paceState.level = Math.max(0, paceState.level - 1)
  if (action === 'camera') onSignal?.('camera')
}
const actionsOfKey = (code: string) => (Object.keys(config.keys) as Action[]).filter((action) => config.keys[action].includes(code))

function onKeyDown(e: KeyboardEvent) {
  if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName ?? '')) return
  if (e.code === 'Escape') onSignal?.('pause')
  const actions = actionsOfKey(e.code), tempo = /^Digit([1-4])$/.exec(e.code)
  if (!active || (actions.length === 0 && !tempo)) return
  e.preventDefault()
  if (e.repeat) return
  keys.add(e.code); actions.forEach(begin)
  if (tempo) paceState.level = Number(tempo[1]) - 1
}
export function installInput() {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', release)
}

const held = (action: Action) => config.keys[action].some((code) => keys.has(code)) || padActions.has(action)
const axis = (plus: Action, minus: Action) => (held(plus) ? 1 : 0) - (held(minus) ? 1 : 0)
/** Keys ramp up like a stick so that short presses stay small corrections. */
function ramp(value: number, target: number, dt: number): number {
  const step = (target === 0 ? 9 : 5.5) * dt
  return Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step
}
function pollPad(): PadState {
  const pad = readPad(config.pad, config.tuning)
  if (active) for (const action of pad.down) if (!padActions.has(action)) begin(action)
  if (pad.buttons.has(9) && !padBefore.has(9)) onSignal?.('pause')
  padBefore = pad.buttons; padActions = pad.down
  return pad
}

export function readControls(dt: number): Controls {
  const pad = pollPad()
  kx = ramp(kx, axis('right', 'left'), dt); ky = ramp(ky, axis('up', 'down'), dt)
  const strongest = (a: number, b: number) => (Math.abs(a) > Math.abs(b) ? a : b)
  controls.x = touch.stick ? touch.x : strongest(pad.x, kx)
  controls.y = touch.stick ? touch.y : strongest(pad.y, ky)
  controls.a = touch.a || latch.a || held('push')
  controls.b = touch.b || latch.b || held('second')
  controls.c = touch.c || latch.c || held('brake')
  controls.d = touch.d || latch.d || held('curve')
  if (config.ownEffort) effort.step({ hard: touch.hard || latch.hard || held('faster'), sprint: touch.sprint || latch.sprint || held('sprint') }, dt)
  controls.look = Math.max(-1, Math.min(1, (touch.look || pad.look || axis('lookRight', 'lookLeft')) * config.lookSens))
  controls.pace = PACES[paceState.level]!
  return controls
}
