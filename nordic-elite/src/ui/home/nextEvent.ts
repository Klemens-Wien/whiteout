import { FORMATS, formatName, type FormatId } from '../../data/rules.ts'
import { rollConditions, venueById, type Venue } from '../../data/venues.ts'
import { nextEvent, weekLabel } from '../../sim/career.ts'
import type { Conditions } from '../../sim/wind.ts'
import { fmtNum } from '../../sim/trial.ts'
import type { Save } from '../../state/save.ts'
import { game } from '../../state/store.ts'
import { WEATHER } from '../kit.tsx'
import { preset } from '../Quick.tsx'

export interface Upcoming { venue: Venue; event: string; when: string; weather: string; open: () => void }
interface Start { venue: string; hill: number; format: FormatId; seed: number; night?: boolean }

const degrees = (t: number) => `${Math.round(t)}°`.replace('-', '−')
const windText = ({ wind }: Conditions) => `${wind.mean >= 0 ? 'Aufwind' : 'Rückenwind'} ${fmtNum(Math.abs(wind.mean))} m/s`
/** The same draw the competition itself makes, so the forecast comes true. */
function forecast(e: Start): string { const day = rollConditions(venueById(e.venue), e.seed, e.night); return `${WEATHER[day.weather]}, ${degrees(day.tempC)}, ${windText(day)}` }
function eventText(e: Start): string { const venue = venueById(e.venue), hill = venue.hills[Math.min(e.hill, venue.hills.length - 1)]!; return `${formatName(FORMATS[e.format], hill.tag === 'Flugschanze')}, HS ${hill.hs}` }

/** What comes next: the career, else the running World Cup season, else the ski flying at the Kulm. */
export function upcoming(save: Save): Upcoming {
  const { career, series } = save, mine = career && nextEvent(career), stop = series?.events[series.index], { go } = game()
  if (career && mine) return { venue: venueById(mine.venue), event: eventText(mine), when: weekLabel(career.year, mine.week), weather: forecast(mine), open: () => go('career') }
  if (series && stop) return { venue: venueById(stop.venue), event: eventText(stop), when: `Bewerb ${series.index + 1} von ${series.events.length}`, weather: forecast(stop), open: () => go('series', 'series') }
  return { venue: venueById('kulm'), event: 'Skifliegen, HS 235', when: 'Jederzeit', weather: 'Ein Flug, danach 7,5 km', open: () => { preset({ venue: 'kulm', hill: 0, format: 'compact', weather: 'auto', cup: 'world' }); go('quick', 'event') } }
}
