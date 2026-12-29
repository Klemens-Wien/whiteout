import type { CSSProperties } from 'react'
import { fmtNum } from '../../sim/trial.ts'

export interface Loss { name: string; lost: number; text?: string }
/** Metres lost per part of the jump, all bars on one scale of at least five metres. */
export function LossBars({ list }: { list: Loss[] }) {
  const most = Math.max(5, ...list.map((l) => l.lost))
  return <ul className="losses">{list.map((l) => { const lost = l.lost < 0.25 ? 0 : l.lost; return <li key={l.name} style={{ '--w': `${(Math.max(0, lost) / most) * 100}%` } as CSSProperties}>
    <span>{l.name}</span><i /><b className="num">{lost ? `−${fmtNum(lost)} m` : '0 m'}</b>{l.text && <small>{l.text}</small>}</li> })}</ul>
}
