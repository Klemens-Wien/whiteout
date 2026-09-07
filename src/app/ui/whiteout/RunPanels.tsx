import { ControlButton } from '../../../features/ui-kit/components/ControlButton/ControlButton'
import { getCourse } from '../../../features/snowboarding/systems/courses'
import type { GameSnapshot } from '../../../features/snowboarding/systems/types'
import { Dialog } from './Dialog'
import { MEDALS, distance, duration, points } from './format'
import styles from './Panels.module.css'

type Actions = { onRestart: () => void; onMenu: () => void }
type PauseProps = Actions & { snapshot: GameSnapshot; onResume: () => void; onSettings: () => void; onGuide: () => void }

export function PausePanel({ snapshot, onResume, onRestart, onMenu, onSettings, onGuide }: PauseProps) {
  return <Dialog title="TAKE A BREATHER." eyebrow="THE MOUNTAIN CAN WAIT" onClose={onResume}>
    <p className={styles.runContext}>{getCourse(snapshot.map).name} · {distance(snapshot.rider.distance)} ridden · {points(snapshot.rider.score)} pts</p>
    <div className={styles.pauseActions}><ControlButton onClick={onResume} data-testid="resume-run">KEEP RIDING ↗</ControlButton><ControlButton onClick={onRestart}>Fresh run</ControlButton><ControlButton onClick={onMenu}>Back to the mountains</ControlButton></div>
    <div className={styles.pauseSecondary}><ControlButton onClick={onGuide}>How to ride</ControlButton><ControlButton onClick={onSettings}>Settings</ControlButton></div>
    <p className={styles.panelNote}>Returning to the mountains or starting fresh ends this run. Personal bests stay saved.</p>
  </Dialog>
}

export function ResultsPanel({ snapshot, onRestart, onMenu }: Actions & { snapshot: GameSnapshot }) {
  const { rider } = snapshot
  const course = getCourse(snapshot.map)
  const medal = course.targets.filter(target => rider.score >= target).length
  return <Dialog title="WHAT A RUN." eyebrow={`${course.name.toUpperCase()} / FINISH LINE`}>
    <div className={styles.resultsScore}>{points(rider.score)}<small>PTS</small></div><div className={styles.medal}>{medal > 0 ? `◆ ${MEDALS[medal].toUpperCase()} MEDAL` : 'THE NEXT RUN IS YOURS.'}</div>
    <div className={styles.resultGrid}><div><span>TIME</span><strong>{duration(rider.elapsed)}</strong></div><div><span>BEST COMBO</span><strong>{points(rider.bestCombo)}</strong></div><div><span>TRICKS / WIPEOUTS</span><strong>{rider.totalTricks} / {rider.wipeouts}</strong></div></div>
    <div className={styles.resultTargets}>{course.targets.map((target, index) => <span key={target} data-earned={rider.score >= target}>◆ {MEDALS[index + 1]} · {points(target)}</span>)}</div>
    <div className={styles.pauseActions}><ControlButton onClick={onRestart}>ONE MORE RUN ↗</ControlButton><ControlButton onClick={onMenu}>Choose a mountain</ControlButton></div>
  </Dialog>
}
