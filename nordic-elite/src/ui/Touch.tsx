import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { director } from '../game/director.ts'
import { latch, paceState, touch, type TouchKey } from '../input/input.ts'
import { useGame } from '../state/store.ts'
import { useTick } from './kit.tsx'
import { ActionButton } from './pad/ActionButton.tsx'
import { EFFORT_NAME, buttonView } from './pad/cue.ts'
import { PAD, PAD_LIMIT, layoutKey, padKind, piecesOf, place, type PadKind, type PadPiece, type PieceId } from './pad/layout.ts'
import { StickView, useStick } from './pad/Stick.tsx'

export const coarse = () => matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch')

const SWIPE = 44
const LOOK_AREA = 0.36
const LOOK_TRAVEL = 130
/** A tap beside a button still counts for the nearest one up to this many px from its edge. */
const NEAR = 34
interface Finger { role: 'stick' | 'look' | 'button'; key: TouchKey | null; id: string; x: number; y: number }

const press = (key: TouchKey, on: boolean) => { touch[key] = on; if (on) latch[key] = true }
const capture = (e: PointerEvent) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic event */ } }

/** The button under or closest to a point, with the distance to its edge (negative inside). */
function nearestButton(root: HTMLElement, x: number, y: number): { id: PieceId; gap: number } | null {
  let best: { id: PieceId; gap: number } | null = null
  for (const element of root.querySelectorAll<HTMLElement>('[data-pad]')) {
    if (element.style.visibility === 'hidden') continue
    const box = element.getBoundingClientRect(), gap = Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2) - box.width / 2
    if (!best || gap < best.gap) best = { id: element.dataset.pad as PieceId, gap }
  }
  return best
}

/** One surface for all fingers: steering half with the stick, action half with the buttons, looking around at the top. */
function useFingers(kind: PadKind, root: RefObject<HTMLDivElement | null>) {
  const s = useGame((q) => q.save.settings), stick = useStick(s), fingers = useRef(new Map<number, Finger>())
  const keyOf = (id: string) => PAD[kind].find((piece) => piece.id === id)?.key ?? null
  const begin = (e: PointerEvent): Finger => {
    const at = { x: e.clientX, y: e.clientY }, near = nearestButton(root.current!, at.x, at.y), steering = s.lefty ? at.x > innerWidth / 2 : at.x < innerWidth / 2
    if (near && (near.gap <= 0 || (!steering && near.gap < NEAR))) return { role: 'button', key: keyOf(near.id), id: near.id, ...at }
    if (steering) return { role: 'stick', key: null, id: '', ...at }
    return at.y < innerHeight * LOOK_AREA ? { role: 'look', key: null, id: '', ...at } : { role: 'button', key: 'a', id: 'push', ...at }
  }
  const taken = (finger: Finger) => [...fingers.current.values()].some((other) => other.role === finger.role && other.key === finger.key)
  const change = (finger: Finger, id: string, key: TouchKey) => { press(finger.key!, false); finger.key = key; finger.id = id; press(key, true) }
  const slide = (finger: Finger, e: PointerEvent) => {
    const near = nearestButton(root.current!, e.clientX, e.clientY), key = near && near.gap < 0 && near.id !== finger.id ? keyOf(near.id) : null
    if (key) change(finger, near!.id, key)
    else if (finger.id === 'push' && kind !== 'jump' && s.gestures && e.clientY - finger.y > SWIPE) change(finger, 'swipe', 'c')
  }
  const down = (e: PointerEvent) => {
    e.preventDefault(); capture(e)
    const finger = begin(e); if (taken(finger)) return
    fingers.current.set(e.pointerId, finger)
    if (finger.role === 'stick') stick.begin(e)
    if (finger.key) press(finger.key, true)
  }
  const move = (e: PointerEvent) => {
    const finger = fingers.current.get(e.pointerId)
    if (finger?.role === 'stick') stick.move(e)
    if (finger?.role === 'look') touch.look = Math.max(-1, Math.min(1, (e.clientX - finger.x) / LOOK_TRAVEL))
    if (finger?.role === 'button') slide(finger, e)
  }
  const up = (e: PointerEvent) => {
    const finger = fingers.current.get(e.pointerId); fingers.current.delete(e.pointerId)
    if (finger?.role === 'stick') stick.end()
    if (finger?.role === 'look') touch.look = 0
    if (finger?.key) press(finger.key, false)
  }
  return { stick, on: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } }
}

export function Pad({ scene }: { scene: 'jump' | 'race' }) {
  const s = useGame((q) => q.save.settings), kind = padKind(scene, s.scheme), root = useRef<HTMLDivElement>(null), { stick, on } = useFingers(kind, root)
  useEffect(() => () => { Object.assign(touch, { a: false, b: false, c: false, d: false, hard: false, sprint: false, look: 0 }) }, [])
  const pace = kind === 'race' && s.scheme === 'beat' ? PAD.race[2]! : null
  return <div className="pad" ref={root} {...on} onContextMenu={(e) => e.preventDefault()}>
    <StickView handle={stick} scene={scene} right={s.lefty} />
    {piecesOf(kind, s.scheme).filter((piece) => piece.key).map((piece) => <ActionButton key={piece.id} id={piece.id} style={place(kind, piece, s)} big={piece.id === 'push'} read={() => buttonView(piece.id, director.jump, director.race)} />)}
    {pace && <PaceColumn piece={pace} />}
  </div>
}

function PaceColumn({ piece }: { piece: PadPiece }) {
  const s = useGame((q) => q.save.settings), [level, setLevel] = useState(paceState.level)
  useTick(() => { if (paceState.level !== level) setLevel(paceState.level) })
  return <div className="pace" style={place('race', piece, s)}>{[3, 2, 1, 0].map((i) => <button type="button" key={i} className={i === level ? 'on' : ''} onPointerDown={(e) => { e.stopPropagation(); paceState.level = i; setLevel(i) }}>{EFFORT_NAME[i]}</button>)}</div>
}

/** Drag the buttons to where the thumbs are. */
export function PadEditor({ kind }: { kind: PadKind }) {
  const s = useGame((q) => q.save.settings), setting = useGame((q) => q.setting), drag = useRef<{ key: string; x: number; y: number; from: [number, number] } | null>(null)
  const within = (value: number, max: number) => Math.max(PAD_LIMIT.min, Math.min(max, value))
  const move = (e: PointerEvent) => {
    const d = drag.current; if (!d) return
    const inward = s.lefty ? 1 : -1
    setting({ layout: { ...s.layout, [d.key]: [within(d.from[0] + inward * (e.clientX - d.x), PAD_LIMIT.maxX), within(d.from[1] - (e.clientY - d.y), PAD_LIMIT.maxY)] } })
  }
  const stop = () => { drag.current = null }
  return <div className="padedit" onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}>
    {piecesOf(kind, s.scheme).map((piece) => <div key={piece.id} className="act edit" style={place(kind, piece, s)} onPointerDown={(e) => {
      const key = layoutKey(kind, piece.id)
      e.currentTarget.parentElement!.setPointerCapture(e.pointerId); drag.current = { key, x: e.clientX, y: e.clientY, from: s.layout[key] ?? [0, 0] }
    }}><span><b>{piece.label}</b></span></div>)}
  </div>
}
