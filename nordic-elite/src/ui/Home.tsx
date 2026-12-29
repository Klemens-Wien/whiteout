import { FORMATS } from '../data/rules.ts'
import { nationByCode } from '../data/nations.ts'
import { VENUES, venueById } from '../data/venues.ts'
import { emit } from '../game/events.ts'
import { LESSONS, lessonMark } from '../game/lessons.ts'
import { TIER_NAME, nextEvent, type Career } from '../sim/career.ts'
import { tableOf } from '../sim/season.ts'
import { game, useGame, type Screen } from '../state/store.ts'
import { Tile } from './gallery/Gallery.tsx'
import { heroAthlete, showOwnAthlete, useMenuStage } from './home/scene.ts'
import { upcoming } from './home/nextEvent.ts'
import { Flag, Icon, IconBtn } from './kit.tsx'
import { Logo } from './Logo.tsx'
import { NavIcon, type NavIconId } from './navIcons.tsx'

interface NavItem { icon: NavIconId; screen: Screen; tab?: string; name: string; note: string; id?: string }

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
const isNew = (seen: string[]) => LESSONS.every((lesson) => !seen.includes(lessonMark(lesson.id)))

const NavButton = ({ item, big }: { item: NavItem; big?: boolean }) => <button type="button" id={item.id} className={big ? 'big' : undefined} onClick={() => { emit('click'); game().go(item.screen, item.tab ?? '') }}>
  <NavIcon id={item.icon} /><span><b>{item.name}</b><small>{item.note}</small></span><Icon i="next" />
</button>

function MainNav() {
  const career = useGame((s) => s.save.career), seen = useGame((s) => s.save.seen)
  useGame((s) => s.save.series)
  const first: NavItem = { id: 'play', icon: 'play', screen: 'modes', name: 'Spielen', note: isNew(seen) ? 'Alle Spielarten, mit Übungen' : 'Alle Spielarten' }
  const items: NavItem[] = [
    { id: 'career', icon: 'career', screen: 'career', name: 'Karriere', note: careerNote(career) },
    { icon: 'cup', screen: 'series', tab: 'series', name: 'Weltcup', note: worldCupNote() },
    { icon: 'quick', screen: 'quick', name: 'Schneller Wettbewerb', note: 'Ort wählen und starten' },
    { icon: 'team', screen: 'comps', tab: 'team', name: 'Teamwettbewerb', note: 'Staffel, Teamsprint, Mixed' },
  ]
  return <nav className="mainnav" aria-label="Hauptmenü"><NavButton item={first} big />{items.map((item) => <NavButton key={item.name} item={item} />)}</nav>
}
const MORE: NavItem[] = [
  { icon: 'athletes', screen: 'athletes', name: 'Athleten', note: 'Echte und erfundene Starter' },
  { icon: 'venues', screen: 'venues', name: 'Austragungsorte', note: `${VENUES.filter((v) => v.real).length} Weltcuporte in 3D` },
  { icon: 'stats', screen: 'stats', name: 'Statistiken', note: 'Bilanz und Bestmarken' },
  { icon: 'settings', screen: 'settings', name: 'Einstellungen', note: 'Steuerung, Grafik, Ton' },
]
function OwnAthlete() {
  useGame((s) => s.save.quick); useGame((s) => s.save.career)
  const own = heroAthlete(), series = game().save.series, standing = series && tableOf(series.points).find((t) => t.id === own.id)
  return <button type="button" className="own" onClick={() => { emit('click'); game().go('athletes', own.id === 'me' ? '' : 'pick') }}>
    <Flag n={own.nation} /><span><b>{own.first} {own.last}</b><small>{standing ? `Weltcup, Platz ${standing.rank}` : nationByCode(own.nation).name}</small></span>
  </button>
}
function NextEvent() {
  const next = upcoming(useGame((s) => s.save))
  return <button type="button" className="nextevent" onClick={() => { emit('click'); next.open() }}>
    <small>Als Nächstes</small><b>{next.venue.place}</b><span className="evline"><Flag n={next.venue.nation} />{next.event}</span><small>{next.when}</small><small>{next.weather}</small>
  </button>
}
const POSTERS: { id: string; art: string; name: string; tab: string; gold?: boolean }[] = [
  { id: 'jumping', art: 'jump', name: 'Skispringen', tab: 'jumping' }, { id: 'flying', art: 'fly', name: 'Skifliegen', tab: 'flying', gold: true }, { id: 'skiing', art: 'xc', name: 'Langlauf', tab: 'skiing' }, { id: 'training', art: 'training', name: 'Training', tab: 'training' },
]

export function Home() {
  useMenuStage(showOwnAthlete, [useGame((s) => s.save.quick)])
  return <main className="home"><i className="homeveil" />
    <h1 className="brand"><Logo /></h1><MainNav />
    <nav className="morenav" aria-label="Weitere Seiten">{MORE.map((item) => <NavButton key={item.name} item={item} />)}</nav>
    <div className="corner"><OwnAthlete /><IconBtn i="help" label="So wird gespielt" on={() => game().go('help')} /></div>
    <NextEvent />
    <div className="posters tiles" role="group" aria-label="Direkt zu">{POSTERS.map((p) => <Tile key={p.id} item={p} on={false} press={() => game().go('modes', p.tab)} />)}</div>
  </main>
}
