import type { CSSProperties } from 'react'
import type { Settings } from '../../state/save.ts'

export type PadKind = 'jump' | 'race'
export interface PadPiece { id: 'push' | 'second' | 'brake' | 'pace'; size: number; height?: number; x: number; y: number; label: string }

/** Default places, measured in px from the lower corner of the action side. Smallest touch target: 64 px. */
export const PAD: Record<PadKind, PadPiece[]> = {
  jump: [{ id: 'push', size: 124, x: 22, y: 22, label: 'Absprung' }, { id: 'second', size: 76, x: 138, y: 104, label: 'Parallel' }],
  race: [{ id: 'push', size: 124, x: 22, y: 22, label: 'Abstoß' }, { id: 'brake', size: 72, x: 138, y: 104, label: 'Bremse' }, { id: 'pace', size: 172, height: 92, x: 22, y: 182, label: 'Tempo' }],
}
export const PAD_LIMIT = { min: -14, maxX: 170, maxY: 150 }

type PlaceSettings = Pick<Settings, 'layout' | 'btnScale' | 'lefty' | 'btnAlpha'>
export const layoutKey = (kind: PadKind, id: PadPiece['id']) => `${kind}.${id}`
/** Room for clock and buttons in the upper corner. */
export const TOP_RESERVE = 84

export interface Frame { x: number; y: number; width: number; height: number }
/** Box of a control in px from the lower corner of the action side. Everything scales together, so nothing overlaps. */
export function frameOf(kind: PadKind, piece: PadPiece, s: Pick<PlaceSettings, 'layout' | 'btnScale'>): Frame {
  const [dx, dy] = s.layout[layoutKey(kind, piece.id)] ?? [0, 0], k = s.btnScale
  return { x: piece.x * k + dx, y: piece.y * k + dy, width: piece.size * k, height: (piece.height ?? piece.size) * k }
}
export function place(kind: PadKind, piece: PadPiece, s: PlaceSettings): CSSProperties {
  const box = frameOf(kind, piece, s), side = s.lefty ? 'left' : 'right'
  return {
    [side]: `calc(env(safe-area-inset-${side}, 0px) + ${box.x}px)`,
    bottom: `min(calc(env(safe-area-inset-bottom, 0px) + ${box.y}px), calc(100dvh - ${TOP_RESERVE + box.height}px))`,
    width: box.width, height: box.height, opacity: 0.35 + 0.65 * s.btnAlpha,
  } as CSSProperties
}
