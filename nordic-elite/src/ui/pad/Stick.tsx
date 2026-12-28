import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import { touch } from '../../input/input.ts'
import type { Settings } from '../../state/save.ts'

const TRAVEL = 56
const DEAD = 0.07
const CORNER = 104

function shape(value: number, sensitivity: number): number {
  const size = Math.abs(value)
  return size < DEAD ? 0 : Math.sign(value) * Math.min(1, ((size - DEAD) / (1 - DEAD)) ** 1.25 * sensitivity)
}
export interface StickHandle { root: RefObject<HTMLDivElement | null>; knob: RefObject<HTMLElement | null>; begin(e: PointerEvent): void; move(e: PointerEvent): void; end(): void }

/** Virtual stick. "float" appears under the thumb, "fixed" stays in the corner. */
export function useStick(s: Pick<Settings, 'stick' | 'sens'>): StickHandle {
  const root = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null), origin = useRef({ x: 0, y: 0 })
  useEffect(() => () => { Object.assign(touch, { x: 0, y: 0, stick: false }) }, [])
  const move = (e: PointerEvent) => {
    let x = (e.clientX - origin.current.x) / TRAVEL, y = (origin.current.y - e.clientY) / TRAVEL
    const length = Math.max(1, Math.hypot(x, y)); x /= length; y /= length
    touch.x = shape(x, s.sens); touch.y = shape(y, s.sens)
    if (knob.current) knob.current.style.transform = `translate(${x * TRAVEL * 0.72}px,${-y * TRAVEL * 0.72}px)`
  }
  const begin = (e: PointerEvent) => {
    const element = root.current!
    if (s.stick === 'fixed') { const box = element.getBoundingClientRect(); origin.current = { x: box.left + box.width / 2, y: box.top + box.height / 2 } }
    else { origin.current = { x: e.clientX, y: e.clientY }; element.style.left = `${e.clientX}px`; element.style.top = `${e.clientY}px`; element.dataset.on = 'true' }
    touch.stick = true; move(e)
  }
  const end = () => {
    Object.assign(touch, { x: 0, y: 0, stick: false })
    if (knob.current) knob.current.style.transform = ''
    if (root.current && s.stick === 'float') root.current.dataset.on = 'false'
  }
  return { root, knob, begin, move, end }
}
export const StickView = ({ handle, fixed, right }: { handle: StickHandle; fixed: boolean; right: boolean }) =>
  <div ref={handle.root} className="stick" data-on={fixed} style={{ left: right ? `calc(100% - ${CORNER}px)` : CORNER, top: `calc(100% - ${CORNER}px)` }}><i ref={handle.knob} /></div>
