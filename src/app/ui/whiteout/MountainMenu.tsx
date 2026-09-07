import { useId, useState } from 'react'
import { ControlButton } from '../../../features/ui-kit/components/ControlButton/ControlButton'
import { COURSES, getCourse } from '../../../features/snowboarding/systems/courses'
import type { MapId, Records } from '../../../features/snowboarding/systems/types'
import { ArrowIcon, Brand } from './Brand'
import { CourseCard } from './CourseCard'
import { MEDALS, distance, duration, points } from './format'
import styles from './Menu.module.css'
import shared from './Whiteout.module.css'

type Props = { records: Records; onStart: (map: MapId, seed?: number) => void; onSettings: () => void; onGuide: () => void }

export function MountainMenu({ records, onStart, onSettings, onGuide }: Props) {
  // eslint-disable-next-line no-restricted-syntax -- Course selection changes the menu's visible details.
  const [selected, setSelected] = useState<MapId>('alpine')
  // eslint-disable-next-line no-restricted-syntax -- Seed entry is a visible form value, never a simulation value.
  const [seed, setSeed] = useState('')
  const seedId = useId()
  const course = getCourse(selected)
  const seedValid = seed === '' || /^\d{1,9}$/.test(seed)
  const record = records[selected]
  return <main className={styles.menu} data-testid="mountain-menu">
    <header className={styles.menuHeader}><div className={styles.headerBrand}>HIGH ALTITUDE. NO LIMITS.</div><nav className={styles.nav} aria-label="Main menu"><ControlButton onClick={onGuide}>How to ride <span aria-hidden="true">↗</span></ControlButton><ControlButton onClick={onSettings}>Settings</ControlButton></nav></header>
    <section className={styles.hero} aria-label="WHITEOUT snowboarding"><div className={styles.eyebrow}><span /> FREESTYLE / FREERIDE / FOREVER</div><Brand /><h1>THE MOUNTAIN<br />IS YOURS.</h1><p>Find your line. Send it into the stratosphere.<br />An endless winter is waiting.</p><div className={styles.altitude}><span className={styles.altitudeLine} /><span>46° 35′ N &nbsp; 07° 57′ E<br /><strong>ABOVE THE EVERYDAY.</strong></span></div></section>
    <section className={styles.destinationSection} aria-label="Choose your mountain">
      <div className={styles.sectionHeading}><h2>CHOOSE YOUR MOUNTAIN</h2><span>04 DESTINATIONS <span aria-hidden="true">/</span> ALL ACCESS</span></div>
      <div className={styles.courseGrid}>{Object.values(COURSES).map((item, index) => <CourseCard key={item.id} course={item} index={index} selected={selected === item.id} record={records[item.id]} onSelect={() => setSelected(item.id)} />)}</div>
      <div className={styles.departure}><div className={styles.courseSummary}><div className={styles.summaryTitle}>{selected === 'infinite' ? 'NO FINISH LINE. JUST FREEDOM.' : 'YOUR NEXT GREAT RUN.'}</div><p>{course.description}</p>{record && <span className={styles.personalBest}>{MEDALS[record.medal] ?? 'Personal best'} · {points(record.score)} PTS · {selected === 'infinite' ? `FARTHEST ${distance(record.distance)}` : record.time > 0 ? `BEST TIME ${duration(record.time)}` : `BEST COMBO ${points(record.bestCombo)}`}</span>}</div>
        {selected === 'infinite' && <div className={styles.seedField}><label htmlFor={seedId}>MOUNTAIN SEED <span>OPTIONAL</span></label><input id={seedId} inputMode="numeric" maxLength={9} placeholder={String(course.seed)} value={seed} onChange={event => setSeed(event.target.value)} aria-invalid={!seedValid} aria-describedby={!seedValid ? `${seedId}-error` : undefined} />{!seedValid && <span id={`${seedId}-error`} className={styles.seedError}>Use up to 9 digits.</span>}</div>}
        <div className={shared.primary}><ControlButton disabled={!seedValid} onClick={() => onStart(selected, selected === 'infinite' && seed ? Number(seed) : undefined)} data-testid="drop-in">DROP IN <ArrowIcon /></ControlButton></div>
      </div>
    </section>
    <footer className={styles.menuFooter}><span>CARVE HARD. FLY HIGH. LAND CLEAN.</span><span><span className={styles.liveDot} /> ORIGINAL MOUNTAIN CULTURE <b>1.0</b></span></footer>
  </main>
}
