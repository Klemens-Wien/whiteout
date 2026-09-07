import { ControlButton } from '../../../features/ui-kit/components/ControlButton/ControlButton'
import { getCourse } from '../../../features/snowboarding/systems/courses'
import type { GameSnapshot } from '../../../features/snowboarding/systems/types'
import { Brand, PauseIcon } from './Brand'
import { distance, duration, points } from './format'
import styles from './RideHud.module.css'

type Props = { snapshot: GameSnapshot; nextFeature?: string; onPause: () => void }

function TrickFeedback({ snapshot }: { snapshot: GameSnapshot }) {
  const { rider } = snapshot
  if (rider.crashTimer > 0) return <div className={styles.wipeout} role="status"><span>THAT ONE HURT.</span><strong>WIPEOUT</strong><p>Score cleared. Dust off. Drop back in.</p></div>
  const pending = rider.pending > 0 || rider.grind > 0
  if (!pending && rider.comboTimer <= 0) return null
  return <div className={styles.trickFeedback}><div className={styles.trickLabel}>{pending ? 'MAKE IT COUNT' : 'STOMPED IT'}</div><strong>{rider.trickText || (rider.grind > 0 ? 'BOARDSLIDE' : 'CLEAN LANDING')}</strong><div className={styles.trickPoints}>{pending ? `+${points(rider.pending)}` : `+${points(rider.lastEvent.points)}`} <span>×{rider.multiplier}</span></div>{!rider.grounded && <span className={styles.landHint}>RELEASE ROTATIONS TO LINE UP THE LANDING</span>}</div>
}

export function RideHud({ snapshot, nextFeature, onPause }: Props) {
  const { rider } = snapshot
  const course = getCourse(snapshot.map)
  const progress = course.length > 0 ? Math.min(100, rider.distance / course.length * 100) : 0
  const boost = Math.max(0, Math.min(100, rider.boost))
  return <div className={styles.hud} data-testid="ride-hud">
    <header className={styles.topbar}><div className={styles.topLeft}><Brand compact /><div className={styles.courseName}>{course.name}<span>{snapshot.map === 'infinite' ? `SEED ${snapshot.seed}` : course.subtitle}</span></div></div><div className={styles.topRight}><span className={styles.clock}>{duration(rider.elapsed)}</span><ControlButton label="Pause run" onClick={onPause}><PauseIcon /></ControlButton></div></header>
    <div className={styles.scoreBlock}><div className={styles.smallLabel}>RUN SCORE <span>×{rider.multiplier}</span></div><div className={styles.score} data-testid="run-score">{points(rider.score)}</div><span className={styles.bestScore}>PERSONAL BEST {points(snapshot.records[snapshot.map]?.score ?? 0)}</span></div>
    <TrickFeedback snapshot={snapshot} />
    {rider.elapsed < 12 && rider.crashTimer <= 0 && <div className={styles.firstRunHint}><span>YOUR LINE STARTS HERE.</span>Carve with A / D · Hold, then release SPACE to jump.<small>Mix tricks in the air. Wipeouts clear your run score.</small></div>}
    <div className={styles.bottomLeft}><div className={styles.boostLabel}><span>BOOST</span><strong>{Math.round(boost)}<small>%</small></strong></div><div className={styles.boostTrack} role="meter" aria-label="Boost" aria-valuenow={Math.round(boost)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${boost}%` }} /></div><div className={styles.boostHint}>LAND TRICKS TO REFILL <kbd>SHIFT</kbd></div>{rider.charge > 0 && <div className={styles.charge}>JUMP CHARGE <div><span style={{ width: `${Math.min(100, rider.charge * 100)}%` }} /></div><b>RELEASE TO POP</b></div>}</div>
    <div className={styles.bottomRight}><div className={styles.speed}>{Math.round(rider.speed * 3.6)}<span>KM/H</span></div><div className={styles.distance}>{distance(rider.distance)} <span>{snapshot.map === 'infinite' ? '/ ∞' : `/ ${distance(course.length)}`}</span></div>{snapshot.map !== 'infinite' && <div className={styles.courseProgress} role="progressbar" aria-label="Course progress" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>}{nextFeature && <div className={styles.nextFeature}>↗ {nextFeature}</div>}</div>
    <div className={styles.keyboardHints}><span><kbd>A D</kbd> CARVE</span><span><kbd>SPACE</kbd> POP</span><span><kbd>Q E</kbd> SPIN</span><span><kbd>W S</kbd> FLIP</span><span><kbd>Z X C</kbd> GRAB</span></div>
  </div>
}
