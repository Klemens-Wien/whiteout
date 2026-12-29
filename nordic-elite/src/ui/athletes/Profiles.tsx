import type { ReactNode } from 'react'
import { originOf, realAthlete, type Origin, type RealAthlete } from '../../data/athletes/index.ts'
import { nationByCode } from '../../data/nations.ts'
import { jumpRating, overall, xcRating, type Athlete, type RaceStyle } from '../../sim/athlete.ts'
import type { Career } from '../../sim/career.ts'
import { tableOf } from '../../sim/season.ts'
import { fmtNum } from '../../sim/trial.ts'
import { game, useGame } from '../../state/store.ts'
import { Facts, SkillBars } from '../kit.tsx'

export const ORIGIN_LABEL: Record<Origin, string> = { active: 'Aktiv', former: 'Ehemalig', fictional: 'Erfunden' }
export const STYLE_LABEL: Record<RaceStyle, string> = { front: 'Frontläufer', pack: 'Taktiker', closer: 'Finisher', climber: 'Bergläufer' }
export const isMine = (athlete: Athlete) => athlete.id === 'me'
export const Status = ({ athlete }: { athlete: Athlete }) => { const origin = originOf(athlete.id); return <b className={`status ${origin}`}>{isMine(athlete) ? 'Deine Karriere' : ORIGIN_LABEL[origin]}</b> }
export const ratings = ({ skills }: Athlete): [string, number][] => [['Springen', Math.round(jumpRating(skills))], ['Langlauf', Math.round(xcRating(skills))], ['Gesamt', overall(skills)]]

const germanDate = (iso: string) => iso.split('-').reverse().map((part) => String(Number(part))).join('.')
const UNKNOWN = <span className="mute small">nicht belegt</span>

function RealProfile({ real }: { real: RealAthlete }) {
  const series = useGame((s) => s.save.series), inGame = series && tableOf(series.points).find((t) => t.id === real.id), stats = real.stats
  const numbers: [string, number | undefined][] = [['Starts', stats?.starts], ['Podien', stats?.podiums], ['Siege', stats?.wins], ['Gesamtweltcup', stats?.overallTitles], ['Olympiamedaillen', stats?.olympicMedals]]
  const known = numbers.filter((n): n is [string, number] => n[1] !== undefined)
  return <div className="stack">
    <p><b className={`status ${real.status}`}>{ORIGIN_LABEL[real.status]}</b> {nationByCode(real.nation).name}</p>
    <Facts list={[['Geboren', real.born ? germanDate(real.born) : UNKNOWN], ['Herkunft', real.place ?? UNKNOWN], ['Verein', real.club ?? UNKNOWN]]} />
    {real.season && <p>{real.season}.</p>}
    {real.worldCup && <p>Gesamtweltcup {real.worldCup.season}: Platz {real.worldCup.rank}</p>}
    {inGame && <p>Weltcup in deinem Spiel: Platz {inGame.rank} mit {inGame.points} Punkten</p>}
    {known.length > 0 && <><h2>Weltcup und Olympia</h2><Facts list={known} /><p className="mute small">Stand: {stats!.asOf}</p></>}
    <h2>Erfolge</h2><ul className="plain">{real.achievements.map((text) => <li key={text}>{text}</li>)}</ul>
    <h2>Quellen</h2><ul className="plain small">{real.sources.map((url) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{new URL(url).hostname.replace('www.', '')}</a></li>)}</ul>
    <p className="mute small">Gesicht, Körperbau und Spielwerte sind für dieses Spiel erfunden. Das Modell ist kein Abbild der echten Person.</p>
  </div>
}
function CareerBests({ career }: { career: Career }) {
  const { bests, results, honours } = career, wins = results.filter((r) => r.rank === 1).length, or = (value: number, text: ReactNode) => (value ? text : 'offen')
  return <><h2>Bestmarken</h2><Facts list={[['Weitester Sprung', or(bests.distance, `${fmtNum(bests.distance)} m`)], ['Beste Punktzahl', or(bests.total, fmtNum(bests.total))], ['Starts', results.length], ['Siege', wins]]} />
    {honours.length > 0 && <><h2>Erfolge</h2><ul className="plain">{honours.map((h, i) => <li key={i}>{h.text}</li>)}</ul></>}</>
}
function InventedProfile({ athlete }: { athlete: Athlete }) {
  const save = game().save, mine = isMine(athlete), series = save.series && tableOf(save.series.points).find((t) => t.id === athlete.id)
  return <div className="stack">
    <p><Status athlete={athlete} /> {nationByCode(athlete.nation).name}</p>
    <Facts list={[['Alter', (mine ? save.career!.year : save.year) - athlete.birthYear], ['Renntyp', STYLE_LABEL[athlete.style]], ['Spielstärke', overall(athlete.skills)]]} />
    {series && <p>Weltcup in deinem Spiel: Platz {series.rank} mit {series.points} Punkten</p>}
    {mine && save.career ? <CareerBests career={save.career} /> : <p className="mute small">Diese Person ist erfunden.</p>}
  </div>
}
export function Profile({ athlete }: { athlete: Athlete }) { const real = realAthlete(athlete.id); return real ? <RealProfile real={real} /> : <InventedProfile athlete={athlete} /> }
export const Skills = ({ athlete }: { athlete: Athlete }) => <div className="stack">
  <Facts list={[...ratings(athlete), ['Renntyp', STYLE_LABEL[athlete.style]]]} />
  <SkillBars s={athlete.skills} />
  <p className="mute small">Eigene Einschätzung für das Spiel, keine offiziellen Werte.</p>
</div>
