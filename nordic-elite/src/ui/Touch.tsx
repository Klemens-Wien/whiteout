import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { director } from '../game/director.ts'
import { latch, paceState, touch } from '../input/input.ts'
import { useGame } from '../state/store.ts'
import { useTick } from './kit.tsx'
import { EFFORT_NAME } from './pad/cue.ts'
import { PAD, PAD_LIMIT, layoutKey, place, type PadKind, type PadPiece } from './pad/layout.ts'
import { PushRing } from './pad/PushRing.tsx'
import { StickView, useStick } from './pad/Stick.tsx'

export const coarse = () => matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch')

const SWIPE = 44
const LOOK_AREA = 0.36
const LOOK_TRAVEL = 130
type Role = 'stick' | 'push' | 'look'
interface Finger { role: Role; x: number; y: number; swiped: boolean }

const press = (key: 'a' | 'b' | 'c', on: boolean) => { touch[key] = on; if (on) latch[key] = true }
const capture = (e: PointerEvent) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic event */ } }

/** Steering side: stick. Action side: a tap anywhere pushes, swiping down brakes, dragging in the upper part looks around. */
export function Pad({ kind }: { kind: PadKind }) {
  const s = useGame((q) => q.save.settings), stick = useStick(s), fingers = useRef(new Map<number, Finger>())
  useEffect(() => () => { Object.assign(touch, { a: false, b: false, c: false, look: 0 }) }, [])
  const roleAt = (e: PointerEvent): Role => {
    const steering = s.lefty ? e.clientX > innerWidth / 2 : e.clientX < innerWidth / 2
    if (steering) return 'stick'
    return e.clientY < innerHeight * LOOK_AREA ? 'look' : 'push'
  }
  const down = (e: PointerEvent) => {
    e.preventDefault(); capture(e)
    const role = roleAt(e)
    if ([...fingers.current.values()].some((f) => f.role === role)) return
    fingers.current.set(e.pointerId, { role, x: e.clientX, y: e.clientY, swiped: false })
    if (role === 'stick') stick.begin(e)
    if (role === 'push') press('a', true)
  }
  const move = (e: PointerEvent) => {
    const finger = fingers.current.get(e.pointerId)
    if (finger?.role === 'stick') stick.move(e)
    if (finger?.role === 'look') touch.look = Math.max(-1, Math.min(1, (e.clientX - finger.x) / LOOK_TRAVEL))
    if (finger?.role === 'push' && kind === 'race' && s.gestures && !finger.swiped && e.clientY - finger.y > SWIPE) { finger.swiped = true; press('a', false); press('c', true) }
  }
  const up = (e: PointerEvent) => {
    const finger = fingers.current.get(e.pointerId); fingers.current.delete(e.pointerId)
    if (finger?.role === 'stick') stick.end()
    if (finger?.role === 'look') touch.look = 0
    if (finger?.role === 'push') { press('a', false); press('c', false) }
  }
  const [push, second] = PAD[kind] as [PadPiece, PadPiece], pace = PAD.race[2]!
  return <div className="pad" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}>
    <StickView handle={stick} fixed={s.stick === 'fixed'} right={s.lefty} />
    <div className="disc" data-pad="a" style={place(kind, push, s)}><PushRing /></div>
    <SideButton kind={kind} piece={second} />
    {kind === 'race' && s.scheme === 'beat' && <PaceColumn piece={pace} />}
  </div>
}

/** Brake in the race, parallel landing in the air. */
function SideButton({ kind, piece }: { kind: PadKind; piece: PadPiece }) {
  const s = useGame((q) => q.save.settings), ref = useRef<HTMLButtonElement>(null), key = kind === 'jump' ? 'b' : 'c'
  useTick(() => { if (kind === 'jump' && ref.current && director.jump) ref.current.style.visibility = director.jump.hud.phase === 'flight' ? 'visible' : 'hidden' })
  const set = (on: boolean) => (e: PointerEvent) => { e.stopPropagation(); if (on) { e.preventDefault(); capture(e) } press(key, on); ref.current!.dataset.on = String(on) }
  return <button type="button" ref={ref} className="disc side" data-pad={key} style={place(kind, piece, s)} onPointerDown={set(true)} onPointerUp={set(false)} onPointerCancel={set(false)}>{piece.label}</button>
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
  const pieces = PAD[kind].filter((piece) => piece.id !== 'pace' || s.scheme === 'beat')
  return <div className="padedit" onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}>
    {pieces.map((piece) => <div key={piece.id} className="disc side" style={place(kind, piece, s)} onPointerDown={(e) => {
      const key = layoutKey(kind, piece.id)
      e.currentTarget.parentElement!.setPointerCapture(e.pointerId); drag.current = { key, x: e.clientX, y: e.clientY, from: s.layout[key] ?? [0, 0] }
    }}>{piece.label}</div>)}
  </div>
}
