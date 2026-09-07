import { Component, useState, type ReactNode } from 'react'
import { ScalableContainer } from '@vibegameengine/ui-scaler'
import { SnowMountainScene } from '../../../scenes/snow-mountain/SnowMountainScene'
import { gameStore } from '../../../features/snowboarding/components/gameStore'
import { useGameInput } from '../../../features/snowboarding/components/useGameInput'
import { useGameSnapshot } from '../../../features/snowboarding/components/useGameSnapshot'
import { featuresNear } from '../../../features/snowboarding/systems/terrain'
import { useResponsiveTargetWidth } from '../../../shared/lib/ui-scale/useResponsiveTargetWidth'
import { MountainMenu } from './MountainMenu'
import { RideHud } from './RideHud'
import { RideGuide } from './RideGuide'
import { PausePanel, ResultsPanel } from './RunPanels'
import { SettingsPanel } from './SettingsPanel'
import { TouchControls } from './TouchControls'
import styles from './Whiteout.module.css'

class MountainBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { console.error('WHITEOUT could not render the mountain.', error) }
  render() {
    if (this.state.failed) return <main className={styles.failure}><h1>A BUMP IN THE RUN.</h1><p>The mountain could not load. Reload to try again.<br />Your saved personal bests will still be here.</p><button type="button" onClick={() => window.location.reload()}>RELOAD THE MOUNTAIN ↗</button></main>
    return this.props.children
  }
}

function WhiteoutOverlay() {
  const snapshot = useGameSnapshot()
  const targetWidth = useResponsiveTargetWidth({ desktop: 1280, mobilePortrait: 390 })
  // eslint-disable-next-line no-restricted-syntax -- Dialog choice belongs to the overlay; it never rerenders the scene.
  const [panel, setPanel] = useState<'settings' | 'guide' | null>(null)
  const closePanel = () => setPanel(null)
  const nearest = featuresNear(snapshot.rider.z, snapshot.map, snapshot.seed, snapshot.rider.x)
    .filter(feature => feature.z > snapshot.rider.z && Math.abs(feature.x - snapshot.rider.x) < 90)
    .sort((a, b) => a.z - b.z)[0]
  const nextFeature = nearest ? `${nearest.kind === 'ramp' ? 'KICKER' : nearest.kind} · ${Math.round(nearest.z - snapshot.rider.z)} m` : undefined
  return <ScalableContainer targetWidth={targetWidth} zIndex={2}><div className={`${styles.overlay} ${snapshot.settings.reducedMotion ? styles.reducedMotion : ''}`}>
    {snapshot.phase === 'menu' ? <MountainMenu records={snapshot.records} onStart={gameStore.start} onSettings={() => setPanel('settings')} onGuide={() => setPanel('guide')} /> : <RideHud snapshot={snapshot} nextFeature={nextFeature} onPause={gameStore.pause} />}
    {snapshot.phase === 'playing' && <TouchControls />}
    {!panel && snapshot.phase === 'paused' && <PausePanel snapshot={snapshot} onResume={gameStore.resume} onRestart={gameStore.restart} onMenu={gameStore.menu} onSettings={() => setPanel('settings')} onGuide={() => setPanel('guide')} />}
    {!panel && snapshot.phase === 'finished' && <ResultsPanel snapshot={snapshot} onRestart={gameStore.restart} onMenu={gameStore.menu} />}
    {panel === 'settings' && <SettingsPanel settings={snapshot.settings} onChange={gameStore.updateSettings} onClose={closePanel} />}
    {panel === 'guide' && <RideGuide onClose={closePanel} />}
  </div></ScalableContainer>
}

export function WhiteoutScreen() {
  useGameInput()
  return <div className={styles.screen}><MountainBoundary><SnowMountainScene /><WhiteoutOverlay /></MountainBoundary></div>
}
