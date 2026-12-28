import { useRef } from 'react'
import { director } from '../../game/director.ts'
import { useTick } from '../kit.tsx'
import { jumpCue, raceCue } from './cue.ts'

const RADIUS = 100
const LENGTH = 2 * Math.PI * RADIUS
const write = (element: HTMLElement | null, text: string) => { if (element && element.textContent !== text) element.textContent = text }

/** Ring that closes towards the right moment. Text inside says what to do and how the last push was. */
export function PushRing() {
  const root = useRef<HTMLDivElement>(null), circle = useRef<SVGCircleElement>(null), label = useRef<HTMLElement>(null), note = useRef<HTMLElement>(null)
  useTick(() => {
    const jump = director.jump, race = director.race, cue = jump ? jumpCue(jump) : race ? raceCue(race) : null
    if (!cue || !root.current) return
    root.current.dataset.tone = cue.tone; root.current.dataset.ready = String(cue.ready); root.current.style.visibility = cue.visible ? 'visible' : 'hidden'
    circle.current!.style.strokeDashoffset = String(LENGTH * (1 - cue.fill))
    write(label.current, cue.label); write(note.current, cue.note)
  })
  return <div className="pring" ref={root}>
    <svg viewBox="0 0 220 220" aria-hidden="true"><circle className="track" cx="110" cy="110" r={RADIUS} /><circle className="fill" ref={circle} cx="110" cy="110" r={RADIUS} strokeDasharray={LENGTH} strokeDashoffset={LENGTH} /></svg>
    <span><b ref={label} /><small ref={note} /></span>
  </div>
}
