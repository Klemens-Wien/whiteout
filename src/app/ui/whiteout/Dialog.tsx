import { useEffect, useId, useRef, type ReactNode } from 'react'
import { ControlButton } from '../../../features/ui-kit/components/ControlButton/ControlButton'
import styles from './Panels.module.css'

type Props = { title: string; eyebrow: string; children: ReactNode; onClose?: () => void; wide?: boolean }

export function Dialog({ title, eyebrow, children, onClose, wide = false }: Props) {
  const panel = useRef<HTMLElement>(null)
  const titleId = useId()
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panel.current?.focus()
    return () => { previousFocus?.focus({ preventScroll: true }) }
  }, [])
  return <div className={styles.backdrop} onKeyDown={event => {
    if (event.key === 'Escape' && onClose) { event.preventDefault(); event.stopPropagation(); onClose() }
    if (event.key !== 'Tab') return
    const elements = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]')
    if (!elements?.length) { event.preventDefault(); return }
    const first = elements[0], last = elements[elements.length - 1]
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) { event.preventDefault(); first.focus() }
  }}>
    <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={`${styles.panel} ${wide ? styles.widePanel : ''}`}>
      <header className={styles.panelHeader}><div><div className={styles.eyebrow}>{eyebrow}</div><h2 id={titleId}>{title}</h2></div>{onClose && <ControlButton label="Close panel" onClick={onClose}>✕</ControlButton>}</header>
      {children}
    </section>
  </div>
}
