import { useEffect } from 'react'
import { emptyInput } from '../systems/simulation'
import type { InputState } from '../systems/types'
import { gameStore } from './gameStore'
import { gameAudio } from './audioEngine'

const keysUsed = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])

function keyboardInput(keys: Set<string>): InputState {
  const held = (...codes: string[]) => codes.some(code => keys.has(code))
  return {
    steer: Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft')),
    tuck: held('KeyW', 'ArrowUp'), brake: held('KeyS', 'ArrowDown'),
    jump: held('Space'), jumpReleased: false, boost: held('ShiftLeft', 'ShiftRight'),
    spin: Number(held('KeyE')) - Number(held('KeyQ')),
    flip: Number(held('KeyW', 'ArrowUp')) - Number(held('KeyS', 'ArrowDown')),
    grab: held('KeyZ') ? 1 : held('KeyX') ? 2 : held('KeyC') ? 3 : 0,
    cork: held('KeyV'),
  }
}

function interfaceTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.closest('[role="dialog"]') !== null)
}

function gamepadInput(pad: Gamepad): InputState {
  const axis = (index: number) => Math.abs(pad.axes[index] ?? 0) < 0.17 ? 0 : pad.axes[index]
  const button = (index: number) => pad.buttons[index]?.pressed ?? false
  return {
    steer: axis(0), tuck: axis(1) < -0.4, brake: button(6), jump: button(0), jumpReleased: false,
    boost: button(7), spin: Number(button(5)) - Number(button(4)), flip: -axis(3),
    grab: button(2) ? 1 : button(1) ? 2 : button(3) ? 3 : 0, cork: button(10),
  }
}

export function useGameInput() {
  useEffect(() => {
    const keys = new Set<string>()
    let pauseButton = false
    const clear = () => { keys.clear(); gameStore.clearInput() }
    const pause = () => { clear(); gameStore.pause() }
    const onKeyDown = (event: KeyboardEvent) => {
      if (interfaceTarget(event.target)) return
      if (event.code === 'Escape' && !event.repeat) {
        clear()
        if (gameStore.getSnapshot().phase === 'paused') gameStore.resume()
        else gameStore.pause()
      }
      if (event.code === 'KeyR' && !event.repeat && gameStore.getSnapshot().phase !== 'menu') { clear(); gameStore.restart() }
      if (!keysUsed.has(event.code) || gameStore.getSnapshot().phase !== 'playing') return
      event.preventDefault()
      keys.add(event.code)
      gameStore.setSourceInput('keyboard', keyboardInput(keys))
    }
    const onKeyUp = (event: KeyboardEvent) => {
      keys.delete(event.code)
      if (keysUsed.has(event.code)) gameStore.setSourceInput('keyboard', keyboardInput(keys))
    }
    const onVisibility = () => { if (document.hidden) pause() }
    const sampleGamepad = () => {
      const pad = navigator.getGamepads?.().find(candidate => candidate?.connected)
      if (!pad) { gameStore.setSourceInput('gamepad', emptyInput()); pauseButton = false; return }
      const pressed = pad.buttons[9]?.pressed ?? false
      if (pressed && !pauseButton) {
        clear()
        if (gameStore.getSnapshot().phase === 'paused') gameStore.resume()
        else gameStore.pause()
      }
      pauseButton = pressed
      gameStore.setSourceInput('gamepad', gamepadInput(pad))
    }
    const removeSampler = gameStore.registerInputSampler(sampleGamepad)
    const pausePoll = window.setInterval(() => { if (gameStore.getSnapshot().phase === 'paused') sampleGamepad() }, 50)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clear()
      removeSampler()
      window.clearInterval(pausePoll)
      gameAudio.dispose()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])
}
