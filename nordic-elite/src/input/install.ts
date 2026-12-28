import { cycleCamera } from '../game/cameras.ts'
import { director } from '../game/director.ts'
import { onEvent, type GameEvent } from '../game/events.ts'
import type { Settings } from '../state/save.ts'
import { useGame } from '../state/store.ts'
import { DEFAULT_KEYS, DEFAULT_PAD, completeBindings } from './actions.ts'
import { activePad } from './gamepad.ts'
import { buzz } from './haptics.ts'
import { config, effort, installInput, isPlaying, setSignalHandler } from './input.ts'
import { stepMenuPad } from './menuPad.ts'

const RUMBLE: Partial<Record<GameEvent, [milliseconds: number, strength: number]>> = {
  pole: [8, 0.25], perfect: [14, 0.45], hasty: [22, 0.2], push: [18, 0.5], edge: [26, 0.7], land: [45, 0.9], crash: [90, 1], fall: [90, 1], gun: [20, 0.5], green: [12, 0.3], finish: [60, 0.8],
}
function apply(s: Settings) {
  config.keys = completeBindings(s.keys, DEFAULT_KEYS); config.pad = completeBindings(s.pad, DEFAULT_PAD)
  config.tuning = { dead: s.padDead, sens: s.padSens }; config.lookSens = s.lookSens
  config.ownEffort = s.scheme === 'poles'; effort.latching = s.latch
}
/** Connects devices, settings and vibration. Call once when the app starts. */
export function installControls(onPause: () => void): () => void {
  installInput(); apply(useGame.getState().save.settings)
  setSignalHandler((signal) => (signal === 'pause' ? onPause() : cycleCamera()))
  const stops = [
    useGame.subscribe((state, old) => { if (state.save.settings !== old.save.settings) apply(state.save.settings) }),
    onEvent((event) => { const rumble = RUMBLE[event]; if (rumble) buzz(...rumble) }),
    director.onFrame((dt) => { if (!isPlaying() || useGame.getState().paused) stepMenuPad(activePad(), dt) }),
  ]
  return () => { for (const stop of stops) stop(); setSignalHandler(null) }
}
