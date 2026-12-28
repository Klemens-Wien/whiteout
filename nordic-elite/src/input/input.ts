/** One input state for keyboard and touch. Scenes read it once per simulation step. */
export interface Controls { x: number; y: number; a: boolean; b: boolean; c: boolean; pace: number }
export const controls: Controls = { x: 0, y: 0, a: false, b: false, c: false, pace: 0.5 }
const keys = new Set<string>()
export const touch = { x: 0, y: 0, stick: false, a: false, b: false, c: false }
/** A tap shorter than one frame must not get lost: it stays set until a scene has read it once. */
export const latch = { a: false, b: false, c: false }
export const PACES = [0.28, 0.56, 0.78, 1] as const
export const paceState = { level: 1 }
let onPause: (() => void) | null = null
export const setPauseHandler = (f: (() => void) | null) => { onPause = f }

const GAME = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyP', 'ShiftLeft', 'ShiftRight', 'KeyT', 'KeyB', 'Digit1', 'Digit2', 'Digit3', 'Digit4'])
let active = false
/** While a scene is running the game keys do not scroll or activate focused buttons. */
export const setGameKeys = (on: boolean) => { active = on; keys.clear(); Object.assign(latch, { a: false, b: false, c: false }); Object.assign(touch, { x: 0, y: 0, stick: false, a: false, b: false, c: false }) }
export function installInput() {
  const typing = (e: KeyboardEvent) => /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName ?? '')
  window.addEventListener('keydown', (e) => {
    if (typing(e)) return
    if (e.code === 'Escape') onPause?.()
    if (!active || !GAME.has(e.code)) return
    e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'Space') latch.a = true
    if (e.code.startsWith('Digit')) paceState.level = Number(e.code[5]) - 1
    if (e.code === 'ArrowUp' || e.code === 'KeyW') paceState.level = Math.min(3, paceState.level + 1)
    if (e.code === 'ArrowDown' || e.code === 'KeyS') paceState.level = Math.max(0, paceState.level - 1)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => { keys.clear(); Object.assign(touch, { x: 0, y: 0, a: false, b: false, c: false }) })
}
let kx = 0, ky = 0
const has = (...k: string[]) => k.some((q) => keys.has(q))
/** Keyboard axes ramp up like a stick so that short taps stay small corrections. */
export function readControls(dt: number): Controls {
  const tx = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0), ty = (has('ArrowUp', 'KeyW') ? 1 : 0) - (has('ArrowDown', 'KeyS') ? 1 : 0)
  const step = (v: number, t: number) => { const r = (t === 0 ? 9 : 5.5) * dt; return Math.abs(t - v) <= r ? t : v + Math.sign(t - v) * r }
  kx = step(kx, tx); ky = step(ky, ty)
  controls.x = touch.stick ? touch.x : kx; controls.y = touch.stick ? touch.y : ky
  controls.a = touch.a || latch.a || has('Space'); controls.b = touch.b || latch.b || has('KeyP', 'ShiftLeft', 'ShiftRight'); controls.c = touch.c || latch.c || has('KeyB'); latch.a = latch.b = latch.c = false
  controls.pace = PACES[paceState.level]!
  return controls
}
