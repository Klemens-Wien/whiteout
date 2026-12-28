import { shape } from './gamepad.ts'

/** Moves the focus through menus with a gamepad: stick or cross to move, A to choose, B to go back. */
const FOCUSABLE = 'button:not([disabled]),a[href],input,select,textarea,[tabindex="0"]'
const REPEAT = 0.22
const TUNING = { dead: 0.5, sens: 1 }
let wait = 0, before = new Set<number>()

function candidates(): HTMLElement[] {
  const layers = document.querySelectorAll('.modal'), root = layers[layers.length - 1] ?? document
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => element.offsetParent !== null)
}
function moveFocus(dx: number, dy: number) {
  const list = candidates(), current = document.activeElement as HTMLElement | null
  if (!current || !list.includes(current)) { list[0]?.focus(); return }
  const from = current.getBoundingClientRect(), x = from.left + from.width / 2, y = from.top + from.height / 2
  let best: HTMLElement | null = null, bestCost = Infinity
  for (const element of list) {
    if (element === current) continue
    const box = element.getBoundingClientRect(), ox = box.left + box.width / 2 - x, oy = box.top + box.height / 2 - y
    const along = ox * dx + oy * dy, across = Math.abs(ox * dy) + Math.abs(oy * dx)
    if (along <= 2) continue
    const cost = along + across * 2.2
    if (cost < bestCost) { bestCost = cost; best = element }
  }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' })
}
export function stepMenuPad(pad: Gamepad | null, dt: number) {
  if (!pad) return
  const buttons = new Set(pad.buttons.flatMap((button, index) => (button.pressed ? [index] : []))), pressed = (index: number) => buttons.has(index) && !before.has(index)
  if (pressed(0)) (document.activeElement as HTMLElement | null)?.click()
  if (pressed(1)) document.querySelector<HTMLElement>('.head .ico')?.click()
  before = buttons; wait -= dt
  const dx = (buttons.has(15) ? 1 : 0) - (buttons.has(14) ? 1 : 0) || Math.sign(shape(pad.axes[0] ?? 0, TUNING)), dy = (buttons.has(13) ? 1 : 0) - (buttons.has(12) ? 1 : 0) || Math.sign(shape(pad.axes[1] ?? 0, TUNING))
  if (dx === 0 && dy === 0) { wait = 0; return }
  if (wait > 0) return
  wait = REPEAT
  if (Math.abs(dy) >= Math.abs(dx)) moveFocus(0, dy); else moveFocus(dx, 0)
}
