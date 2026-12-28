import { useEffect, useRef, type PointerEvent } from 'react'
import { director } from '../game/director.ts'

const RADIANS_PER_PIXEL = 0.011
const KEY_STEP = 0.35

const turnBy = (radians: number) => { if (director.show) director.show.turn += radians }
export const turnTo = (radians: number) => { if (director.show) director.show.turn = radians }

/** Free space beside the panel: dragging or the arrow keys turn the athlete. */
export function TurnArea({ label }: { label: string }) {
  const lastX = useRef<number | null>(null)
  useEffect(() => () => turnTo(0), [])
  const start = (e: PointerEvent<HTMLDivElement>) => { lastX.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }
  const move = (e: PointerEvent) => {
    if (lastX.current === null) return
    turnBy((e.clientX - lastX.current) * RADIANS_PER_PIXEL)
    lastX.current = e.clientX
  }
  const stop = () => { lastX.current = null }
  return <div className="turnarea" role="group" tabIndex={0} aria-label={label}
    onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}
    onKeyDown={(e) => { if (e.key === 'ArrowLeft') turnBy(-KEY_STEP); if (e.key === 'ArrowRight') turnBy(KEY_STEP) }} />
}
