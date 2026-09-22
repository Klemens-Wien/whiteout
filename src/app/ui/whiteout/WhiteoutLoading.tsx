import type { BootstrapOverlayState } from '../../../features/bootstrap/ui/BootstrapGate'
import { SummitMark } from './Brand'
import styles from './WhiteoutLoading.module.css'

export function WhiteoutLoading({ state }: { state: BootstrapOverlayState }) {
  return <main className={styles.loading}>
    <SummitMark /><h1>WHITEOUT</h1><p>FINDING FRESH TRACKS</p>
    <div className={styles.track} role="progressbar" aria-label="Loading" aria-valuenow={Math.round(state.progress * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${state.progress * 100}%` }} /></div>
    {state.error ? <div role="alert"><p>{state.error}</p><button type="button" onClick={() => state.onRetry?.()}>TRY AGAIN</button></div> : <small>THE MOUNTAIN IS ALMOST YOURS.</small>}
  </main>
}
