import type { CSSProperties } from 'react'
import type { TouchKey } from '../../input/input.ts'
import type { PushScheme } from '../../sim/stroke.ts'
import type { Settings } from '../../state/save.ts'

/** `poles` is the race pad with four buttons, `race` the one for the older ways of pushing. */
export type PadKind = 'jump' | 'poles' | 'race'
export type PieceId = 'push' | 'fast' | 'sprint' | 'curve' | 'second' | 'brake' | 'pace'
export interface PadPiece { id: PieceId; key: TouchKey | null; size: number; height?: number; x: number; y: number; label: string }

/** Default places, measured in px from the lower corner of the action side. The thumb rests on the biggest button. */
export const PAD: Record<PadKind, PadPiece[]> = {
  jump: [{ id: 'push', key: 'a', size: 128, x: 20, y: 20, label: 'Absprung' }, { id: 'second', key: 'b', size: 78, x: 140, y: 108, label: 'Parallel' }],
  poles: [
    { id: 'push', key: 'a', size: 116, x: 16, y: 16, label: 'Stockeinsatz' }, { id: 'fast', key: 'hard', size: 82, x: 120, y: 118, label: 'Beschleunigen' },
    { id: 'sprint', key: 'sprint', size: 74, x: 26, y: 160, label: 'Sprint' }, { id: 'curve', key: 'd', size: 74, x: 148, y: 24, label: 'Kurve' },
  ],
  race: [{ id: 'push', key: 'a', size: 124, x: 22, y: 22, label: 'Abstoß' }, { id: 'brake', key: 'c', size: 72, x: 138, y: 104, label: 'Bremse' }, { id: 'pace', key: null, size: 172, height: 92, x: 22, y: 182, label: 'Tempo' }],
}
export const padKind = (scene: 'jump' | 'race', scheme: PushScheme): PadKind => (scene === 'jump' ? 'jump' : scheme === 'poles' ? 'poles' : 'race')
export const piecesOf = (kind: PadKind, scheme: PushScheme) => PAD[kind].filter((piece) => piece.id !== 'pace' || scheme === 'beat')
export const PAD_LIMIT = { min: -14, maxX: 170, maxY: 150 }

type PlaceSettings = Pick<Settings, 'layout' | 'btnScale' | 'lefty' | 'btnAlpha'>
export const layoutKey = (kind: PadKind, id: PieceId) => `${kind}.${id}`
/** Room for speed and buttons in the upper corner. */
export const TOP_RESERVE = 84
/** On narrow screens the whole group shrinks so that it never reaches further than this share of the width. */
const NARROW = 0.545
const reach = (kind: PadKind) => Math.max(...PAD[kind].map((piece) => piece.x + piece.size))

export interface Frame { x: number; y: number; width: number; height: number }
/** Box of a control in px from the lower corner of the action side. Everything scales together, so nothing overlaps. */
export function frameOf(kind: PadKind, piece: PadPiece, s: Pick<PlaceSettings, 'layout' | 'btnScale'>): Frame {
  const [dx, dy] = s.layout[layoutKey(kind, piece.id)] ?? [0, 0], k = s.btnScale
  return { x: piece.x * k + dx, y: piece.y * k + dy, width: piece.size * k, height: (piece.height ?? piece.size) * k }
}
export function place(kind: PadKind, piece: PadPiece, s: PlaceSettings): CSSProperties {
  const box = frameOf(kind, piece, s), side = s.lefty ? 'left' : 'right', perPixel = (NARROW * 100) / (reach(kind) * s.btnScale)
  const span = (px: number) => `min(${px.toFixed(1)}px, ${(px * perPixel).toFixed(2)}vw)`
  return {
    [side]: `calc(env(safe-area-inset-${side}, 0px) + ${span(box.x)})`,
    bottom: `min(calc(env(safe-area-inset-bottom, 0px) + ${span(box.y)}), calc(100dvh - ${TOP_RESERVE + box.height}px))`,
    width: span(box.width), height: span(box.height), '--a': 0.3 + 0.6 * s.btnAlpha,
  } as CSSProperties
}
