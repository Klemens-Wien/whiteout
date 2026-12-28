/** Everything a player can do, with the default keys and gamepad buttons. */
export const ACTIONS = ['left', 'right', 'up', 'down', 'push', 'second', 'brake', 'faster', 'sprint', 'curve', 'slower', 'lookLeft', 'lookRight', 'camera'] as const
export type Action = (typeof ACTIONS)[number]
export type Bindings<T> = Record<Action, T[]>
type Scene = 'jump' | 'race' | 'both'

export const ACTION_INFO: Record<Action, { name: string; scene: Scene }> = {
  left: { name: 'Links', scene: 'both' }, right: { name: 'Rechts', scene: 'both' },
  up: { name: 'Vorlage (Springen)', scene: 'jump' }, down: { name: 'Rücklage (Springen)', scene: 'jump' },
  push: { name: 'Stockeinsatz, Absprung, Telemark', scene: 'both' }, second: { name: 'Parallele Landung', scene: 'jump' },
  brake: { name: 'Bremsen (Langlauf)', scene: 'race' },
  faster: { name: 'Beschleunigen, bergab Hocke', scene: 'race' }, sprint: { name: 'Sprint', scene: 'race' }, curve: { name: 'Kurventechnik', scene: 'race' },
  slower: { name: 'Tempo tiefer (vorgegebener Takt)', scene: 'race' },
  lookLeft: { name: 'Nach links schauen', scene: 'both' }, lookRight: { name: 'Nach rechts schauen', scene: 'both' },
  camera: { name: 'Kamera wechseln', scene: 'both' },
}
export const DEFAULT_KEYS: Bindings<string> = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  push: ['Space'], second: ['ShiftLeft', 'KeyP'], brake: ['ArrowDown', 'KeyS'], faster: ['ArrowUp', 'KeyW'], sprint: ['ShiftLeft', 'KeyK'], curve: ['KeyF', 'KeyJ'], slower: ['KeyX'],
  lookLeft: ['KeyQ'], lookRight: ['KeyE'], camera: ['KeyC'],
}
/** Button numbers of the "standard" gamepad mapping. */
export const DEFAULT_PAD: Bindings<number> = {
  left: [14], right: [15], up: [12], down: [13], push: [0, 7], second: [1], brake: [1, 6], faster: [5], sprint: [2], curve: [4], slower: [11], lookLeft: [], lookRight: [], camera: [3],
}
export const PAD_BUTTON_NAME = ['A / Kreuz', 'B / Kreis', 'X / Quadrat', 'Y / Dreieck', 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2', 'Ansicht', 'Menü', 'Linker Stick', 'Rechter Stick', 'Steuerkreuz oben', 'Steuerkreuz unten', 'Steuerkreuz links', 'Steuerkreuz rechts']

const MAX_PER_ACTION = 2
const collide = (a: Action, b: Action) => { const x = ACTION_INFO[a].scene, y = ACTION_INFO[b].scene; return x === y || x === 'both' || y === 'both' }

/** Fills actions that are missing in an older save with the defaults. */
export function completeBindings<T>(saved: Partial<Bindings<T>> | undefined, defaults: Bindings<T>): Bindings<T> {
  return Object.fromEntries(ACTIONS.map((action) => [action, Array.isArray(saved?.[action]) ? saved[action] : defaults[action]])) as Bindings<T>
}
/** Assigns a key or button. It leaves every other action it would collide with; the oldest of three assignments drops out. */
export function assign<T>(bindings: Bindings<T>, action: Action, value: T): Bindings<T> {
  const next = Object.fromEntries(ACTIONS.map((other) => [other, other !== action && collide(other, action) ? bindings[other].filter((v) => v !== value) : bindings[other]])) as Bindings<T>
  next[action] = [value, ...bindings[action].filter((v) => v !== value)].slice(0, MAX_PER_ACTION)
  return next
}
/** Actions nobody can trigger any more after a change. */
export const unassigned = (bindings: Bindings<unknown>): Action[] => ACTIONS.filter((action) => bindings[action].length === 0)

const KEY_NAME: Record<string, string> = { Space: 'Leertaste', ArrowLeft: 'Pfeil links', ArrowRight: 'Pfeil rechts', ArrowUp: 'Pfeil auf', ArrowDown: 'Pfeil ab', ShiftLeft: 'Umschalt links', ShiftRight: 'Umschalt rechts', ControlLeft: 'Strg links', ControlRight: 'Strg rechts', AltLeft: 'Alt', AltRight: 'Alt Gr', Enter: 'Eingabe', Tab: 'Tabulator', Backspace: 'Rücktaste' }
export const keyName = (code: string) => KEY_NAME[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Ziffernblock ')
