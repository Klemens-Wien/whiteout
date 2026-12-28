import { useMemo, useRef } from 'react'
import { director } from '../../game/director.ts'
import type { JumpHud, JumpPlay } from '../../game/JumpPlay.ts'
import type { Hill } from '../../sim/hill.ts'
import { useTick } from '../kit.tsx'

const WIDTH = 300, HEIGHT = 56, PAD_Y = 5
type Step = 'inrun' | 'jump' | 'flight' | 'landing'
const STEPS: [Step, string][] = [['inrun', 'Anlauf'], ['jump', 'Absprung'], ['flight', 'Flug'], ['landing', 'Landung']]

/** Side view of the hill, scaled so that length and height both fill the strip. */
function sideView(hill: Hill) {
  const top = hill.inrun(hill.inrunLen + 8), low = hill.landY(hill.xU), end = hill.xU + (hill.xEnd - hill.xU) * 0.45
  const px = (x: number) => ((x - top.x) / (end - top.x)) * WIDTH, py = (y: number) => PAD_Y + ((top.y - y) / (top.y - low)) * (HEIGHT - PAD_Y * 2)
  let track = '', slope = ''
  for (let i = 0; i <= 24; i++) { const at = hill.inrun((hill.inrunLen + 8) * (1 - i / 24)); track += `${i ? 'L' : 'M'}${px(at.x).toFixed(1)} ${py(at.y).toFixed(1)}` }
  for (let i = 0; i <= 40; i++) { const x = (i / 40) * end; slope += `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(hill.landY(x)).toFixed(1)}` }
  return { track, slope, area: `${slope}L${WIDTH} ${HEIGHT}L${px(0).toFixed(1)} ${HEIGHT}Z`, px, py }
}
function stepOf(h: JumpHud): Step {
  if (h.phase === 'gate' || h.phase === 'inrun') return h.phase === 'inrun' && h.eta < 1 ? 'jump' : 'inrun'
  if (h.phase === 'flight') return h.mode !== 'none' || h.ttg < 1 ? 'landing' : 'flight'
  return 'landing'
}
function position(play: JumpPlay, hill: Hill): { x: number; y: number } {
  const s = play.state
  if (s.phase === 'gate' || s.phase === 'inrun') return hill.inrun(Math.max(0, s.dist))
  return s.phase === 'flight' ? { x: s.x, y: s.y } : { x: s.x, y: hill.landY(s.x) }
}

/** Where the athlete is on the hill, with K point, hill size and the distance to beat. */
export function HillStrip({ hill, beat }: { hill: Hill; beat: number }) {
  const view = useMemo(() => sideView(hill), [hill]), dot = useRef<SVGGElement>(null), steps = useRef<HTMLParagraphElement>(null)
  const mark = (distance: number) => { const x = hill.xAtDist(distance); return { x: view.px(x), y: view.py(hill.landY(x)) } }
  const k = mark(hill.spec.k), hs = mark(hill.spec.hs), lead = beat > 0 ? mark(beat) : null
  useTick(() => {
    const play = director.jump; if (!play || !dot.current) return
    const at = position(play, hill), step = stepOf(play.hud)
    dot.current.setAttribute('transform', `translate(${view.px(at.x).toFixed(1)} ${view.py(at.y).toFixed(1)})`)
    if (steps.current && steps.current.dataset.step !== step) steps.current.dataset.step = step
  })
  return <div className="strip hill"><svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
    <path className="area" d={view.area} /><path className="line" d={view.track} /><path className="line" d={view.slope} />
    <path className="k" d={`M${k.x} ${k.y - 6}v12`} /><path className="hs" d={`M${hs.x} ${hs.y - 6}v12`} />{lead && <path className="beat" d={`M${lead.x} ${lead.y - 9}v18`} />}
    <g ref={dot}><path className="own rim" d="M0 0h.01" /><path className="own" d="M0 0h.01" /></g>
  </svg><p ref={steps} data-step="inrun">{STEPS.map(([id, name]) => <span key={id} data-id={id}>{name}</span>)}</p></div>
}
