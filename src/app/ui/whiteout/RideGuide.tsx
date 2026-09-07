import { useState } from 'react'
import { ControlButton } from '../../../features/ui-kit/components/ControlButton/ControlButton'
import { Dialog } from './Dialog'
import styles from './Panels.module.css'

const KEYBOARD = [['A / D or ← / →', 'Carve left / right'], ['W / S', 'Tuck / brake on snow'], ['Hold → release SPACE', 'Charge and pop an ollie'], ['SHIFT', 'Boost'], ['Q / E', 'Spin in the air'], ['W / S in air', 'Frontflip / backflip'], ['Z / X / C', 'Indy / Melon / Tailgrab'], ['V + boost in air', 'Cork'], ['ESC / R', 'Pause / restart']]
const GAMEPAD = [['LEFT STICK', 'Carve'], ['A · hold → release', 'Charge and pop'], ['RT / LT', 'Boost / brake'], ['LB / RB', 'Spin'], ['RIGHT STICK ↑ / ↓', 'Flip'], ['X / B / Y', 'Indy / Melon / Tailgrab'], ['START', 'Pause / resume']]
const TOUCH = [['◀ / ▶', 'Hold to carve'], ['JUMP · hold → release', 'Charge and pop'], ['BOOST', 'Hold for extra speed'], ['SPIN', 'Hold while airborne'], ['GRAB', 'Hold while airborne'], ['Ⅱ', 'Pause and open settings']]

export function RideGuide({ onClose }: { onClose: () => void }) {
  // eslint-disable-next-line no-restricted-syntax -- Selecting a device changes the displayed control guide.
  const [device, setDevice] = useState<'keyboard' | 'gamepad' | 'touch'>('keyboard')
  const rows = device === 'keyboard' ? KEYBOARD : device === 'gamepad' ? GAMEPAD : TOUCH
  return <Dialog title="FIND YOUR FLOW." eyebrow="A LITTLE KNOW-HOW. A LOT OF AIR." onClose={onClose} wide>
    <div className={styles.guideIntro}><div><b>01 / CARVE</b><p>You ride downhill automatically. Small turns build a clean line. Brake before tight sections.</p></div><div><b>02 / SEND IT</b><p>Release a charged jump at the lip. Kickers and halfpipes launch you into bigger tricks.</p></div><div><b>03 / STICK IT</b><p>Release rotations before touching down. Mix tricks and land clean to build your multiplier and boost.</p></div></div>
    <div className={styles.deviceTabs} aria-label="Control device">{(['keyboard', 'gamepad', 'touch'] as const).map(value => <ControlButton key={value} active={device === value} onClick={() => setDevice(value)}>{value}</ControlButton>)}</div>
    <dl className={styles.controlList}>{rows.map(([key, action]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{action}</dd></div>)}</dl>
    <div className={styles.warning}><span aria-hidden="true">↘</span><p><strong>BIG AIR. REAL CONSEQUENCES.</strong>A wipeout clears your entire run score and combo. Your personal bests stay safe. Land upright and avoid trees and rocks.</p></div>
    <p className={styles.panelNote}>Ride onto rails to grind. Explore wide in The Infinite: fresh terrain streams in every direction. Press R to start a fresh run.</p>
  </Dialog>
}
