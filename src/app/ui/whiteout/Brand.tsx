import styles from './Whiteout.module.css'

export function SummitMark({ small = false }: { small?: boolean }) {
  return <svg aria-hidden="true" className={small ? styles.smallMark : styles.summitMark} viewBox="0 0 56 56" fill="none"><path d="M3 43 23 7h12L15 43H3Zm20 0 15-27 15 27H40l-5-10-6 10h-6Z" fill="currentColor" /><path d="M3 49h50" stroke="currentColor" strokeWidth="3" /></svg>
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={compact ? styles.compactBrand : styles.brand}><SummitMark small={compact} /><span>WHITEOUT<span className={styles.registered}>®</span></span></div>
}

export function ArrowIcon() {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" /></svg>
}

export function PauseIcon() {
  return <svg aria-hidden="true" width="16" height="18" viewBox="0 0 16 18" fill="currentColor"><path d="M2 2h4v14H2zm8 0h4v14h-4z" /></svg>
}
