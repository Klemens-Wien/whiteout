import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as PE } from 'react'
import { PACES, controls, latch, paceState, touch } from '../input/input.ts'
import { director } from '../game/director.ts'
import { useGame } from '../state/store.ts'
import { useTick } from './kit.tsx'

export const coarse = () => matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch')
/** Haptic tick where the device offers one (iOS Safari does not). */
export const buzz = (ms: number | number[]) => { if (useGame.getState().save.settings.vibrate) try { navigator.vibrate?.(ms) } catch { /* not available */ } }
export type PadKind = 'jump' | 'race'
export interface PadBtn { id: string; size: number; x: number; y: number; label: string }
/** Default places, measured in px from the lower corner of the action side. */
export const PAD: Record<PadKind, PadBtn[]> = {
  jump: [{ id: 'a', size: 108, x: 26, y: 26, label: 'Absprung' }, { id: 'b', size: 72, x: 146, y: 20, label: 'Parallel' }],
  race: [{ id: 'a', size: 104, x: 26, y: 24, label: 'Schub' }, { id: 'c', size: 66, x: 144, y: 18, label: 'Bremse' }, { id: 'p', size: 82, x: 142, y: 92, label: 'Tempo' }],
}
export function place(kind: PadKind, b: PadBtn, s: { layout: Record<string, [number, number]>; btnScale: number; lefty: boolean; btnAlpha: number }): CSSProperties {
  const [dx, dy] = s.layout[`${kind}.${b.id}`] ?? [0, 0], up = b.id === 'p' && innerHeight > innerWidth ? [-116, 58] : [0, 0], side = s.lefty ? 'left' : 'right', d = b.size * s.btnScale
  return { [side]: `calc(max(env(safe-area-inset-${side}, 0px), 0px) + ${b.x + dx + up[0]!}px)`, bottom: `calc(env(safe-area-inset-bottom, 0px) + ${b.y + dy + up[1]!}px)`, width: d, ...(b.id === 'p' ? {} : { height: d }), opacity: 0.35 + 0.65 * s.btnAlpha } as CSSProperties
}
const R = 100, LEN = 2 * Math.PI * R
export const PACE_NAME = ['Locker', 'Renntempo', 'Hart', 'Sprint']

export function Pad({ kind }: { kind: PadKind }) {
  const s = useGame((q) => q.save.settings), stick = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null), ids = useRef<{ stick: number | null; ox: number; oy: number; swipe: Map<number, { y: number; done: boolean }> }>({ stick: null, ox: 0, oy: 0, swipe: new Map() }), aRef = useRef<HTMLDivElement>(null), bRef = useRef<HTMLDivElement>(null), ring = useRef<SVGCircleElement>(null), lab = useRef<HTMLSpanElement>(null), [pace, setPace] = useState(paceState.level)
  const RAD = 54
  useEffect(() => { if (s.stick === 'fixed' && stick.current) { stick.current.style.display = 'block' } return () => { Object.assign(touch, { x: 0, y: 0, stick: false, a: false, b: false, c: false }) } }, [s.stick])
  const left = (x: number) => (s.lefty ? x > innerWidth * 0.52 : x < innerWidth * 0.48)
  const move = (e: PE) => { const q = ids.current; if (e.pointerId !== q.stick) { const w = q.swipe.get(e.pointerId); if (w && kind === 'race' && s.gestures && !w.done && Math.abs(e.clientY - w.y) > 38) { w.done = true; touch.a = false; paceState.level = Math.max(0, Math.min(3, paceState.level + (e.clientY < w.y ? 1 : -1))); buzz(8) } return } let x = (e.clientX - q.ox) / RAD, y = (q.oy - e.clientY) / RAD; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } const dz = (v: number) => { const a = Math.abs(v); return a < 0.07 ? 0 : Math.sign(v) * Math.min(1, ((a - 0.07) / 0.93) ** 1.25 * s.sens) }; touch.x = dz(x); touch.y = dz(y); if (knob.current) knob.current.style.transform = `translate(${x * RAD * 0.72}px,${-y * RAD * 0.72}px)` }
  const down = (e: PE) => {
    e.preventDefault(); const q = ids.current; try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* synthetic event */ }
    if (left(e.clientX) && q.stick === null) { q.stick = e.pointerId; const el = stick.current!; if (s.stick === 'fixed') { const b = el.getBoundingClientRect(); q.ox = b.left + b.width / 2; q.oy = b.top + b.height / 2 } else { q.ox = e.clientX; q.oy = e.clientY; el.style.left = `${q.ox}px`; el.style.top = `${q.oy}px`; el.style.display = 'block' } touch.stick = true; move(e) }
    else if (s.gestures) { q.swipe.set(e.pointerId, { y: e.clientY, done: false }); if (kind === 'jump') touch.a = latch.a = true }
  }
  const up = (e: PE) => { const q = ids.current; if (e.pointerId === q.stick) { q.stick = null; touch.x = touch.y = 0; touch.stick = false; if (knob.current) knob.current.style.transform = ''; if (s.stick === 'float' && stick.current) stick.current.style.display = 'none' } else if (q.swipe.delete(e.pointerId) && kind === 'jump') touch.a = false }
  const hold = (k: 'a' | 'b' | 'c') => ({ onPointerDown: (e: PE) => { e.stopPropagation(); e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic event */ } touch[k] = latch[k] = true; e.currentTarget.classList.add('on'); buzz(10) }, onPointerUp: (e: PE) => { e.stopPropagation(); touch[k] = false; e.currentTarget.classList.remove('on') }, onPointerCancel: (e: PE) => { touch[k] = false; e.currentTarget.classList.remove('on') } })
  useTick(() => {
    if (paceState.level !== pace) setPace(paceState.level)
    const j = director.jump, r = director.race; let f = 0, col = '#f3f5f7', t = ''
    if (j) { const h = j.hud; if (h.stage === 'ready' || h.stage === 'intro') { t = 'Los'; f = h.light === 2 ? 1 : 0; col = '#46c97e' } else if (h.phase === 'inrun') { t = 'Absprung'; f = Math.max(0, Math.min(1, 1 - h.eta / 1.4)); if (h.eta < 0.09) col = '#46c97e' } else if (h.phase === 'flight') { t = 'Telemark'; f = h.mode === 'none' ? Math.max(0, Math.min(1, 1 - h.ttg / 1.4)) : 1; if (h.ttg < 0.12) col = '#46c97e' } if (bRef.current) bRef.current.style.visibility = h.phase === 'flight' ? 'visible' : 'hidden'; if (aRef.current) aRef.current.style.visibility = h.stage === 'landed' || h.stage === 'replay' || h.phase === 'outrun' ? 'hidden' : 'visible' }
    if (r) { const h = r.hud; t = h.tuckable ? 'Hocke' : 'Schub'; if (h.beatOn) { const c = Math.min(h.beat, 1 - h.beat); f = 1 - c * 2; if (c < 0.12) col = '#46c97e' } }
    if (ring.current) { ring.current.style.strokeDashoffset = String(LEN * (1 - f)); ring.current.style.stroke = col } if (lab.current && lab.current.textContent !== t) lab.current.textContent = t
  })
  const [A, B, P] = PAD[kind] as [PadBtn, PadBtn, PadBtn?]
  return <div className="pad" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}>
    <div ref={stick} className="stick" style={{ display: s.stick === 'fixed' ? 'block' : 'none', left: s.lefty ? 'calc(100% - 100px)' : 100, top: 'calc(100% - 100px)' }}><i ref={knob} /></div>
    <div ref={aRef} className="act" data-pad="a" style={place(kind, A, s)} {...hold('a')}><svg viewBox="0 0 214 214"><circle ref={ring} cx="107" cy="107" r={R} fill="none" strokeWidth="9" strokeDasharray={LEN} strokeDashoffset={LEN} /></svg><span ref={lab}>{A.label}</span></div>
    <div ref={bRef} className="act" data-pad={B.id} style={{ ...place(kind, B, s), fontSize: 13 }} {...hold(B.id as 'b')}>{B.label}</div>
    {P && <div className="pace" style={place(kind, P, s)}>{[3, 2, 1, 0].map((i) => <button type="button" key={i} className={i === pace ? 'on' : ''} onPointerDown={(e) => { e.stopPropagation(); paceState.level = i; setPace(i); buzz(8) }}>{PACE_NAME[i]}</button>)}</div>}
  </div>
}
/** Drag the buttons to where the thumbs are. */
export function PadEditor({ kind }: { kind: PadKind }) {
  const s = useGame((q) => q.save.settings), setting = useGame((q) => q.setting), drag = useRef<{ id: string; x: number; y: number; o: [number, number] } | null>(null)
  return <div style={{ position: 'relative', height: 330, background: 'var(--p)', overflow: 'hidden', touchAction: 'none' }} onPointerMove={(e) => { const d = drag.current; if (!d) return; const sg = s.lefty ? 1 : -1, c = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)); setting({ layout: { ...s.layout, [d.id]: [c(d.o[0] + sg * (e.clientX - d.x), -20, 160), c(d.o[1] - (e.clientY - d.y), -20, 150)] } }) }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
    {PAD[kind].map((b) => <div key={b.id} className="act" style={{ ...place(kind, b, s), ...(b.id === 'p' ? { height: 176, borderRadius: 4 } : {}), fontSize: 13 }} onPointerDown={(e) => { e.currentTarget.parentElement!.setPointerCapture(e.pointerId); const id = `${kind}.${b.id}`; drag.current = { id, x: e.clientX, y: e.clientY, o: s.layout[id] ?? [0, 0] } }}>{b.label}</div>)}
  </div>
}
export { PACES, controls }
