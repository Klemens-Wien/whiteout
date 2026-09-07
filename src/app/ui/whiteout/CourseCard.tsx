import type { Course, RecordEntry } from '../../../features/snowboarding/systems/types'
import { distance, points } from './format'
import styles from './Menu.module.css'

function CourseArt({ id }: { id: Course['id'] }) {
  return <svg className={styles.courseArt} viewBox="0 0 360 145" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id={`sky-${id}`} x2="0" y2="1"><stop stopColor="var(--art-top)" /><stop offset="1" stopColor="var(--art-bottom)" /></linearGradient></defs>
    <path fill={`url(#sky-${id})`} d="M0 0h360v145H0z" /><circle cx="280" cy="40" r={id === 'bluehour' ? 15 : 24} fill="var(--art-sun)" />
    <path d="M0 111 65 54 100 77 157 9 220 82 259 43 360 104V145H0Z" fill="var(--art-back)" />
    <path d="m94 82 63-73 64 74-42-27-21 4-13-23-13 33-16-7Z" fill="#e4f3f6" opacity=".8" />
    <path d="M0 131 50 98 92 113 141 77 185 105 260 65 306 105 360 91V145H0Z" fill="var(--art-front)" />
    <path d="m214 145 12-18-14-11 18-8 8-22m-16 59 15-18-14-12 16-7 8-20" stroke="#d6eff9" strokeWidth="2" fill="none" opacity=".7" />
    <path d="M0 31c43-11 66-8 95-17S178 2 214 8M0 42c47-12 64-6 96-17s77-12 119-6M0 53c43-10 72-7 104-17" stroke="#e3f4fa" fill="none" opacity=".13" />
    {id === 'infinite' && <path d="M149 48c-25-24-41 14-22 24 13 8 30-18 42-24 23-12 33 20 13 25-12 3-24-18-33-25Z" stroke="#efffff" strokeWidth="3" fill="none" />}
  </svg>
}

type Props = { course: Course; index: number; selected: boolean; record?: RecordEntry; onSelect: () => void }

export function CourseCard({ course, index, selected, record, onSelect }: Props) {
  return <button className={`${styles.courseCard} ${styles[course.id]}`} aria-pressed={selected} onClick={onSelect} type="button" data-testid={`course-${course.id}`}>
    <div className={styles.artFrame}><CourseArt id={course.id} /><span className={styles.cardIndex}>0{index + 1}</span><span className={styles.cardTag}>{course.tag}</span><span className={styles.selectedMark} aria-hidden="true">↗</span></div>
    <div className={styles.cardBody}><div className={styles.courseTitle}>{course.name}</div><div className={styles.cardMeta}><span>{course.id === 'infinite' ? 'UNLIMITED TERRAIN' : distance(course.length)}</span><span>{record ? `${points(record.score)} PB` : course.subtitle}</span></div></div>
  </button>
}
