import { useRef, type ReactNode, type RefObject } from 'react'
import { Vector3 } from 'three'
import { cycleCamera } from '../../game/cameras.ts'
import { director } from '../../game/director.ts'
import { keyName } from '../../input/actions.ts'
import { config } from '../../input/input.ts'
import { useGame } from '../../state/store.ts'
import { IconBtn } from '../kit.tsx'

export const write = (ref: RefObject<HTMLElement | null>, text: string) => { if (ref.current && ref.current.textContent !== text) ref.current.textContent = text }
export const pushKey = () => keyName(config.keys.push[0] ?? 'Space')
const pause = () => { useGame.getState().set({ paused: true }); if (director.play) director.play.paused = true }
export const PlayButtons = () => <div className="pbtn"><IconBtn i="camera" label="Kamera wechseln" on={cycleCamera} /><IconBtn i="pause" label="Pause" on={pause} /></div>

/** Big number with unit and one line below, same place in both disciplines. */
export const Readout = ({ value, unit, children }: { value: RefObject<HTMLElement | null>; unit: RefObject<HTMLElement | null>; children: ReactNode }) =>
  <div className="readout"><p><b ref={value} /><small ref={unit} /></p><div>{children}</div></div>

/** Countdown or result with an optional second line. */
export function useCall() {
  const ref = useRef<HTMLDivElement>(null)
  const show = (big: string, small = '') => {
    const element = ref.current, key = `${big}|${small}`
    if (!element || element.dataset.k === key) return
    element.dataset.k = key
    element.replaceChildren(big, ...(small ? [Object.assign(document.createElement('small'), { textContent: small })] : []))
  }
  return { ref, show }
}

export interface ScreenSpot { x: number; y: number; perMetre: number }
const point = new Vector3()
/** Where the athlete is on screen in CSS px, `up` metres above the feet, or null outside the picture. */
export function athleteOnScreen(up: number): ScreenSpot | null {
  const stage = director.stage; if (!stage) return null
  const { camera, focus } = stage
  point.copy(focus); point.y += up
  const distance = point.distanceTo(camera.position); point.project(camera)
  if (point.z > 1 || distance < 1.6 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null
  return { x: ((point.x + 1) / 2) * innerWidth, y: ((1 - point.y) / 2) * innerHeight, perMetre: innerHeight / 2 / Math.tan((camera.fov * Math.PI) / 360) / distance }
}
