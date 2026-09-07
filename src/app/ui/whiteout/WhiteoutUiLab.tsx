import { useState } from 'react'
import { ScalableContainer } from '@vibegameengine/ui-scaler'
import { useReportInitialRenderReady } from '../../../features/bootstrap'
import { getCourse } from '../../../features/snowboarding/systems/courses'
import { createRider } from '../../../features/snowboarding/systems/simulation'
import type { GameSnapshot, MapId } from '../../../features/snowboarding/systems/types'
import { useResponsiveTargetWidth } from '../../../shared/lib/ui-scale/useResponsiveTargetWidth'
import { MountainMenu } from './MountainMenu'
import { RideHud } from './RideHud'
import { RideGuide } from './RideGuide'
import { PausePanel, ResultsPanel } from './RunPanels'
import { SettingsPanel } from './SettingsPanel'
import { TouchControls } from './TouchControls'
import styles from './Whiteout.module.css'

function sampleSnapshot(map: MapId): GameSnapshot {
  const rider = createRider(map, getCourse(map).seed)
  return { map, seed: 777, phase: 'playing', revision: 0, settings: { music: .4, sound: .7, quality: 'high', reducedMotion: false, assist: true }, records: {}, rider: { ...rider, score: 12450, pending: 1380, trickText: 'INDY + BACKFLIP 360', speed: 28, distance: 875, elapsed: 94, bestCombo: 4860, totalTricks: 14, wipeouts: 2, multiplier: 3, grounded: false } }
}

export function WhiteoutUiLab() {
  // DOM-only inspection replaces the 3D lab stage because the subject is screen layout.
  useReportInitialRenderReady()
  const targetWidth = useResponsiveTargetWidth({ desktop: 1280, mobilePortrait: 390 })
  const requested = new URLSearchParams(window.location.search).get('state') ?? 'menu'
  // eslint-disable-next-line no-restricted-syntax -- The isolated lab renders deterministic UI states selected by its controls.
  const [state, setState] = useState(requested)
  // eslint-disable-next-line no-restricted-syntax -- The lab's data is static presentation input, with no active simulation.
  const [snapshot, setSnapshot] = useState(() => sampleSnapshot('alpine'))
  const start = (map: MapId) => { setSnapshot(sampleSnapshot(map)); setState('hud') }
  return <div className={styles.screen} style={{ background: 'linear-gradient(155deg, #88b6c9 0%, #a9c6cc 40%, #537686 40.1%, #172f3f 100%)' }}><ScalableContainer targetWidth={targetWidth} zIndex={2}><div className={styles.overlay}>
    {state === 'menu' && <MountainMenu records={snapshot.records} onStart={start} onGuide={() => setState('guide')} onSettings={() => setState('settings')} />}
    {['hud', 'pause', 'crash', 'results'].includes(state) && <RideHud snapshot={state === 'crash' ? { ...snapshot, rider: { ...snapshot.rider, score: 0, crashTimer: 2 } } : snapshot} nextFeature="KICKER · 84 m" onPause={() => setState('pause')} />}
    {state === 'hud' && <TouchControls />}
    {state === 'pause' && <PausePanel snapshot={snapshot} onResume={() => setState('hud')} onRestart={() => start(snapshot.map)} onMenu={() => setState('menu')} onSettings={() => setState('settings')} onGuide={() => setState('guide')} />}
    {state === 'results' && <ResultsPanel snapshot={snapshot} onRestart={() => start(snapshot.map)} onMenu={() => setState('menu')} />}
    {state === 'settings' && <SettingsPanel settings={snapshot.settings} onChange={change => setSnapshot(current => ({ ...current, settings: { ...current.settings, ...change } }))} onClose={() => setState('menu')} />}
    {state === 'guide' && <RideGuide onClose={() => setState('menu')} />}
    <label style={{ position: 'absolute', right: 5, bottom: 4, zIndex: 30, background: '#112937', padding: '4px 6px', fontSize: 8, pointerEvents: 'auto' }}>LAB STATE <select aria-label="Lab state" data-testid="lab-state" value={state} onChange={event => setState(event.target.value)} style={{ marginLeft: 6, padding: 2, border: '1px solid #698491', color: '#fff', background: '#223b49', fontSize: 9 }}>{['menu', 'hud', 'pause', 'crash', 'results', 'settings', 'guide'].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
  </div></ScalableContainer></div>
}
