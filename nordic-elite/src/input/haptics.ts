import { useGame } from '../state/store.ts'
import { activePad } from './gamepad.ts'

/** Short vibration of the phone or the gamepad. iOS Safari offers none, there the call has no effect. */
export function buzz(milliseconds: number, strength = 0.5) {
  if (!useGame.getState().save.settings.vibrate) return
  try {
    navigator.vibrate?.(milliseconds)
    void activePad()?.vibrationActuator?.playEffect('dual-rumble', { duration: milliseconds * 3, strongMagnitude: strength * 0.6, weakMagnitude: strength }).catch(() => undefined)
  } catch { /* the device refuses vibration */ }
}
