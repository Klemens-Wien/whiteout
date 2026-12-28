import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import { director } from '../../game/director.ts'
import { touch } from '../../input/input.ts'
import type { Settings } from '../../state/save.ts'
import { useTick } from '../kit.tsx'
import { Glyph } from './glyphs.tsx'
import { steerHint } from './steerHint.ts'

const TRAVEL = 56
const DEAD = 0.07

function shape(value: number, sensitivity: number): number {
  const size = Math.abs(value)
  return size < DEAD ? 0 : Math.sign(value) * Math.min(1, ((size - DEAD) / (1 - DEAD)) ** 1.25 * sensitivity)
}
export interface StickHandle { root: RefObject<HTMLDivElement | null>; knob: RefObject<HTMLElement | null>; begin(e: PointerEvent): void; move(e: PointerEvent): void; end(): void }

/** Virtual stick. It rests in its corner; "float" jumps under the thumb, "fixed" stays where it is. */
export function useStick(s: Pick<Settings, 'stick' | 'sens'>): StickHandle {
  const root = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null), origin = useRef({ x: 0, y: 0 })
  useEffect(() => () => { Object.assign(touch, { x: 0, y: 0, stick: false }) }, [])
  const move = (e: PointerEvent) => {
    let x = (e.clientX - origin.current.x) / TRAVEL, y = (origin.current.y - e.clientY) / TRAVEL
    const length = Math.max(1, Math.hypot(x, y)); x /= length; y /= length
    touch.x = shape(x, s.sens); touch.y = shape(y, s.sens)
    if (knob.current) knob.current.style.transform = `translate(${x * TRAVEL * 0.66}px,${-y * TRAVEL * 0.66}px)`
  }
  const begin = (e: PointerEvent) => {
    const element = root.current!
    if (s.stick === 'fixed') { const box = element.getBoundingClientRect(); origin.current = { x: box.left + box.width / 2, y: box.top + box.height / 2 } }
    else { origin.current = { x: e.clientX, y: e.clientY }; element.style.left = `${e.clientX}px`; element.style.top = `${e.clientY}px` }
    element.dataset.on = 'true'; touch.stick = true; move(e)
  }
  const end = () => {
    Object.assign(touch, { x: 0, y: 0, stick: false })
    if (knob.current) knob.current.style.transform = ''
    if (root.current) { root.current.dataset.on = 'false'; root.current.style.left = ''; root.current.style.top = '' }
  }
  return { root, knob, begin, move, end }
}
export type StickScene = 'jump' | 'race'
const EDGE: Record<StickScene, [up: string, down: string]> = { jump: ['Vorlage', 'Rücklage'], race: ['', 'Bremse'] }

/** The lit arc shows where to steer while the athlete is out of balance. */
export function StickView({ handle, scene, right }: { handle?: StickHandle; scene: StickScene; right: boolean }) {
  const arc = useRef<SVGGElement>(null), [up, down] = EDGE[scene]
  useTick(() => {
    if (!arc.current) return
    const hint = steerHint(director.jump)
    arc.current.style.opacity = String(hint.strength); arc.current.style.transform = `rotate(${hint.angle}deg)`; arc.current.dataset.tone = hint.tone
  })
  return <div ref={handle?.root} className={`stick${right ? ' right' : ''}`} data-on="false" data-scene={scene}>
    <svg className="srim" viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="60" /><g ref={arc} className="sarc"><path d="M34 12a60 60 0 0 1 60 0" /></g></svg>
    <span className="sl"><Glyph name="left" /></span><span className="sr"><Glyph name="right" /></span>
    {scene === 'jump' && <span className="su"><small>{up}</small></span>}<span className="sd"><small>{down}</small></span>
    <i ref={handle?.knob} />
  </div>
}
