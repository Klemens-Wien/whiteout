import { ControlButton } from '../../../features/ui-kit/components/ControlButton/ControlButton'
import { ControlSlider } from '../../../features/ui-kit/components/ControlSlider/ControlSlider'
import type { Settings } from '../../../features/snowboarding/systems/types'
import { Dialog } from './Dialog'
import styles from './Panels.module.css'

type Props = { settings: Settings; onChange: (settings: Partial<Settings>) => void; onClose: () => void }

export function SettingsPanel({ settings, onChange, onClose }: Props) {
  return <Dialog title="YOUR SETUP." eyebrow="MAKE IT FEEL RIGHT" onClose={onClose}>
    <div className={styles.settingsGroup}><h3>AUDIO</h3><ControlSlider label="Music" value={settings.music} onChange={music => onChange({ music })} /><ControlSlider label="Board & mountain" value={settings.sound} onChange={sound => onChange({ sound })} /></div>
    <div className={styles.settingsGroup}><h3>THE VIEW</h3><div className={styles.settingRow}><span>Graphics quality<small>Performance uses lighter mountain detail.</small></span><div className={styles.choices}><ControlButton active={settings.quality === 'high'} onClick={() => onChange({ quality: 'high' })}>High</ControlButton><ControlButton active={settings.quality === 'performance'} onClick={() => onChange({ quality: 'performance' })}>Performance</ControlButton></div></div><label className={styles.toggleRow}><span>Reduced motion<small>Calmer camera and fewer speed effects.</small></span><input type="checkbox" checked={settings.reducedMotion} onChange={event => onChange({ reducedMotion: event.target.checked })} /></label></div>
    <div className={styles.settingsGroup}><h3>THE RIDE</h3><label className={styles.toggleRow}><span>Landing assist<small>Helps align the board when you release rotations.</small></span><input type="checkbox" checked={settings.assist} onChange={event => onChange({ assist: event.target.checked })} /></label></div>
    <p className={styles.panelNote}>Your setup and personal bests save on this device automatically.</p><div className={styles.panelFooter}><ControlButton onClick={onClose}>ALL SET <span aria-hidden="true">↗</span></ControlButton></div>
  </Dialog>
}
