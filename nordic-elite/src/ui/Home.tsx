import { FORMATS } from '../data/rules.ts'
import { VENUES, rollConditions, venueById, type Venue } from '../data/venues.ts'
import { director } from '../game/director.ts'
import { look } from '../game/flow.ts'
import { LESSONS, lessonMark } from '../game/lessons.ts'
import { myAthlete } from '../game/quick.ts'
import { suitsReady } from '../render/athlete/suits.ts'
import type { Athlete } from '../sim/athlete.ts'
import { TIER_NAME, nextEvent, type Career } from '../sim/career.ts'
import { tableOf } from '../sim/season.ts'
import type { Conditions } from '../sim/wind.ts'
import { nationByCode } from '../data/nations.ts'
import { game, roster, useGame, type Screen } from '../state/store.ts'
import { Flag, Icon, IconBtn } from './kit.tsx'

/** Calm winter weather for every scene behind a menu: clear day, or the evening light of the start page. */
export function menuDay(venue: Venue, weather: 'sun' | 'dusk' = 'sun'): Conditions {
  const day = rollConditions(venue, 7)
  return { ...day, weather, hour: 14, tempC: Math.min(-3, day.tempC), wind: { mean: 0.6, gust: 0.5, cross: 0.4 } }
}
/** Venue behind the menus: where the career continues, otherwise the first World Cup stop. */
export async function openMenuVenue() {
  const career = game().save.career, event = career && nextEvent(career), venue = event ? venueById(event.venue) : VENUES[0]!
  await director.venue(venue, menuDay(venue, 'dusk'), 'race', 'NORDIC ELITE')
  await showHero()
}
/** The own athlete in skiing gear and the best of the other class in jumping gear. */
function heroPair(): [Athlete, Athlete] {
  const own = game().save.career?.athlete ?? myAthlete()
  return [own, roster().find((a) => a.gender !== own.gender)!]
}
export async function showHero() {
  const career = game().save.career, [own, other] = heroPair()
  await suitsReady([own.nation, other.nation])
  if (game().screen !== 'home' || !director.show || !director.stage?.venue) return
  director.show.side = 0.46
  director.show.hero(look(own, 'xc', career?.bib ?? 1), look(other, 'jump', 2), `${own.id}${career?.helmet}`)
}

interface MenuItem { screen: Screen; tab?: string; name: string; note: string }
function careerNote(career: Career | null): string {
  if (!career) return 'Vom Juniorencup in den Weltcup'
  const event = nextEvent(career)
  return `${TIER_NAME[career.tier]}, Woche ${career.week}${event ? `: ${venueById(event.venue).place}` : ''}`
}
function worldCupNote(): string {
  const series = game().save.series
  if (!series) return `Saison ${game().save.year}/${String(game().save.year + 1).slice(2)}`
  const next = series.events[series.index]
  return next ? `Als Nächstes ${venueById(next.venue).place}, ${FORMATS[next.format].short}` : 'Saison abgeschlossen'
}
const lessonsLeft = (seen: string[]) => LESSONS.filter((lesson) => !seen.includes(lessonMark(lesson.id))).length

function HeroCaption() {
  useGame((s) => s.save.quick); useGame((s) => s.save.career)
  const [own] = heroPair(), series = game().save.series, standing = series && tableOf(series.points).find((t) => t.id === own.id)
  return <button type="button" className="herocap" onClick={() => game().go('athletes', own.id === 'me' ? '' : 'pick')}>
    <Flag n={own.nation} /><span><b>{own.first} {own.last}</b><small>{nationByCode(own.nation).name}{standing ? `, Weltcup Platz ${standing.rank}` : ''}</small></span>
  </button>
}

export function Home() {
  const career = useGame((s) => s.save.career), seen = useGame((s) => s.save.seen), go = useGame((s) => s.go), left = lessonsLeft(seen)
  const items: MenuItem[] = [
    { screen: 'series', tab: 'series', name: 'Weltcup', note: worldCupNote() },
    { screen: 'quick', name: 'Schneller Bewerb', note: 'Ort, Format und Wetter wählen' },
    { screen: 'athletes', name: 'Athleten', note: 'Echte und erfundene Starter' },
    { screen: 'venues', name: 'Orte', note: `${VENUES.filter((v) => v.real).length} Weltcuporte in 3D` },
    { screen: 'stats', name: 'Statistiken', note: 'Bilanz und Bestmarken' },
    { screen: 'settings', name: 'Einstellungen', note: 'Steuerung, Grafik, Ton' },
  ]
  return <main className="home"><div className="shade" /><div className="menuwrap stack">
    <h1 className="brand">NORDIC<span>ELITE</span></h1>
    <div className="stack" style={{ gap: 8 }}>
      <button type="button" id="play" className="slab" onClick={() => go('modes')}><span><b>Spielen</b><small>{left === LESSONS.length ? `Neu hier? ${LESSONS.length} kurze Übungen zeigen die Steuerung` : 'Alle Spielarten, Training und Übungen'}</small></span><Icon i="next" /></button>
      <button type="button" id="career" className="slab second" onClick={() => go('career')}><span><b>Karriere</b><small>{careerNote(career)}</small></span><Icon i="next" /></button>
      <nav className="menu" aria-label="Hauptmenü">{items.map((item) => <button type="button" key={item.screen} onClick={() => go(item.screen, item.tab ?? '')}><b>{item.name}</b><small>{item.note}</small></button>)}</nav>
    </div></div>
    <HeroCaption />
    <div className="homehelp"><IconBtn i="help" label="So wird gespielt" on={() => go('help')} /></div>
  </main>
}
