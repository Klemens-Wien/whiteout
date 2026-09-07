import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { gameStore } from '../../../features/snowboarding/components/gameStore'
import type { InputState } from '../../../features/snowboarding/systems/types'
import styles from './RideHud.module.css'

type HoldProps = { label: string; children: ReactNode; press: Partial<InputState>; release: Partial<InputState>; pop?: boolean; accent?: boolean }

function HoldControl({ label, children, press, release, pop = false, accent = false }: HoldProps) {
  const pointer = useRef<number | null>(null)
  const releaseState = useRef(release)
  const source = `touch:${label}`
  useEffect(() => () => { gameStore.setSourceInput(source, { ...releaseState.current, jumpReleased: false }) }, [source])
  const end = (event: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    if (pointer.current !== event.pointerId) return
    pointer.current = null
    event.currentTarget.dataset.held = 'false'
    gameStore.setSourceInput(source, { ...release, ...(pop ? { jumpReleased: !cancelled } : {}) })
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    event.preventDefault()
  }
  return <button type="button" aria-label={label} className={`${styles.holdButton} ${accent ? styles.touchAccent : ''}`} onContextMenu={event => event.preventDefault()} onPointerDown={event => {
    if (pointer.current !== null) return
    pointer.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.dataset.held = 'true'
    gameStore.setSourceInput(source, press)
    event.preventDefault()
  }} onPointerUp={event => end(event, false)} onPointerCancel={event => end(event, true)} onLostPointerCapture={event => end(event, true)}>{children}</button>
}

export function TouchControls() {
  return <div className={styles.touchControls} aria-label="Touch riding controls"><div className={styles.touchCarve}><HoldControl label="Carve left" press={{ steer: -1 }} release={{ steer: 0 }}><span>◀</span></HoldControl><HoldControl label="Carve right" press={{ steer: 1 }} release={{ steer: 0 }}><span>▶</span></HoldControl><span className={styles.touchCaption}>CARVE</span></div><div className={styles.touchTricks}><HoldControl label="Hold to spin" press={{ spin: 1 }} release={{ spin: 0 }}>SPIN</HoldControl><HoldControl label="Hold to grab" press={{ grab: 1 }} release={{ grab: 0 }}>GRAB</HoldControl></div><div className={styles.touchActions}><HoldControl label="Hold to boost" press={{ boost: true }} release={{ boost: false }}>BOOST</HoldControl><HoldControl label="Hold and release to jump" press={{ jump: true }} release={{ jump: false }} pop accent>JUMP<span>HOLD → RELEASE</span></HoldControl></div></div>
}
