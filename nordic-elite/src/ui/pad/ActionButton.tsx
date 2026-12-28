import { useRef, useState, type CSSProperties } from 'react'
import { useTick } from '../kit.tsx'
import type { ButtonView } from './cue.ts'
import { glyphPath } from './glyphs.tsx'

const RADIUS = 100
const LENGTH = 2 * Math.PI * RADIUS
const write = (element: HTMLElement | null, text: string) => { if (element && element.textContent !== text) element.textContent = text }
interface Parts { root: HTMLDivElement; ring: SVGCircleElement; path: SVGPathElement; label: HTMLElement; note: HTMLElement }

function apply(parts: Parts, v: ButtonView) {
  const { root, ring, path } = parts, data = root.dataset
  root.style.visibility = v.visible ? 'visible' : 'hidden'
  if (data.tone !== v.tone) data.tone = v.tone
  if (data.on !== String(v.on)) data.on = String(v.on)
  if (data.dim !== String(v.dim)) data.dim = String(v.dim)
  ring.style.strokeDashoffset = String(LENGTH * (1 - v.fill))
  const d = glyphPath(v.glyph); if (path.getAttribute('d') !== d) path.setAttribute('d', d)
  path.style.transform = v.mirrored ? 'scaleX(-1)' : ''
  write(parts.label, v.label); write(parts.note, v.note)
}
/** Round button with symbol, name and a ring that closes towards the right moment. Draws only, touches are read by the pad. */
export function ActionButton({ id, read, style, big = false }: { id: string; read: () => ButtonView | null; style?: CSSProperties; big?: boolean }) {
  const root = useRef<HTMLDivElement>(null), ring = useRef<SVGCircleElement>(null), path = useRef<SVGPathElement>(null), label = useRef<HTMLElement>(null), note = useRef<HTMLElement>(null), [first] = useState(read)
  useTick(() => {
    const v = read()
    if (v && root.current) apply({ root: root.current, ring: ring.current!, path: path.current!, label: label.current!, note: note.current! }, v)
  })
  return <div ref={root} className={`act${big ? ' big-act' : ''}`} data-pad={id} style={style}>
    <svg className="aring" viewBox="0 0 220 220" aria-hidden="true"><circle className="track" cx="110" cy="110" r={RADIUS} /><circle ref={ring} className="fill" cx="110" cy="110" r={RADIUS} strokeDasharray={LENGTH} strokeDashoffset={LENGTH} /></svg>
    <span><svg className="glyph" viewBox="0 0 32 32" aria-hidden="true"><path ref={path} d={glyphPath(first?.glyph ?? 'poles')} /></svg><b ref={label}>{first?.label}</b><small ref={note}>{first?.note}</small></span>
  </div>
}
