import { useRef } from 'react'
import type { JumpHud, JumpPlay } from '../../game/JumpPlay.ts'
import { director } from '../../game/director.ts'
import { clamp } from '../../sim/math.ts'
import { useTick } from '../kit.tsx'
import { CUE_TIME } from '../pad/cue.ts'
import { steerHint } from '../pad/steerHint.ts'
import { athleteOnScreen, type ScreenSpot } from './shared.tsx'

const RADIUS = 100, FAR = 88
/** Middle of the body above the feet and the reach of body and skis, in metres. */
const BODY: Record<'inrun' | 'flight' | 'outrun', [up: number, reach: number]> = { inrun: [0.55, 1.15], flight: [0.35, 1.4], outrun: [0.85, 1.25] }

/** Seconds until the next action, or null when nothing is due. */
function nextAction(play: JumpPlay): number | null {
  const h = play.hud
  if (h.phase === 'inrun') return play.state.pressed ? null : h.eta
  return h.phase === 'flight' && h.mode === 'none' ? h.ttg : null
}
function size(spot: ScreenSpot | null, reach: number): number {
  const small = Math.min(innerWidth, innerHeight)
  return clamp(spot ? spot.perMetre * reach : small * 0.2, 50, small * 0.27)
}
const busy = (h: JumpHud) => h.stage === 'run' && (h.phase === 'inrun' || h.phase === 'flight' || h.phase === 'outrun')

/** Frame around the athlete: the lit arc says where to steer, the outer ring closes until the moment to act. */
export function AthleteRing() {
  const root = useRef<SVGSVGElement>(null), arc = useRef<SVGGElement>(null), closing = useRef<SVGCircleElement>(null)
  useTick(() => {
    const play = director.jump, svg = root.current; if (!play || !svg) return
    const h = play.hud, shown = busy(h) && play.setup.control !== 'ai'
    svg.style.opacity = shown ? '1' : '0'; if (!shown) return
    const [up, reach] = BODY[h.phase as 'inrun'], spot = play.setup.camera === 'ego' ? null : athleteOnScreen(up), radius = size(spot, reach)
    svg.style.transform = `translate(${spot?.x ?? innerWidth / 2}px,${spot?.y ?? innerHeight * 0.46}px) scale(${radius / RADIUS})`
    const hint = steerHint(play), left = nextAction(play), near = left !== null && left < CUE_TIME
    arc.current!.style.transform = `rotate(${hint.angle}deg)`; arc.current!.style.opacity = String(hint.strength); svg.dataset.tone = hint.strength > 0 ? hint.tone : 'go'
    closing.current!.style.opacity = near ? '1' : '0'; closing.current!.dataset.ready = String(near && left < 0.09)
    if (near) closing.current!.setAttribute('r', String(RADIUS + clamp(left / CUE_TIME, 0, 1) * FAR))
  })
  return <svg ref={root} className="aframe" viewBox="-200 -200 400 400" width="400" height="400" aria-hidden="true">
    <circle className="calm" r={RADIUS} /><circle ref={closing} className="closing" r={RADIUS} />
    <g ref={arc} className="aarc"><path d="M-64 -77a100 100 0 0 1 128 0" /><path d="M-10 -116l10 -11 10 11" /></g>
  </svg>
}
