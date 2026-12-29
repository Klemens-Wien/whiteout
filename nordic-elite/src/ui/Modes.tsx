import { FORMATS } from '../data/rules.ts'
import { VENUES } from '../data/venues.ts'
import { LESSONS, lessonMark } from '../game/lessons.ts'
import { TIER_NAME, nextEvent } from '../sim/career.ts'
import { SEASON_WEEKS, tableOf, type Series } from '../sim/season.ts'
import type { Save } from '../state/save.ts'
import { game, useGame, type Screen } from '../state/store.ts'
import { Gallery, type GalleryItem } from './gallery/Gallery.tsx'
import { preset } from './Quick.tsx'
import { goUp } from './backTo.ts'

const open = (screen: Screen, tab = '') => () => game().go(screen, tab)
const running = (series: Series | null): series is Series => !!series && series.index < series.events.length
const eventOf = (series: Series) => `${series.index + 1} von ${series.events.length}`

function careerMode({ career }: Save): GalleryItem {
  const base = { id: 'career', art: 'career', name: 'Karriere' }
  if (!career) return { ...base, text: 'Mit 17 im Juniorencup beginnen, trainieren, aufsteigen und einmal das Gelbe Trikot tragen.', facts: [['Start', 'Juniorencup'], ['Saison', `${SEASON_WEEKS} Wochen`], ['Ziel', 'Weltcup']], actions: [{ label: 'Karriere beginnen', on: open('career') }] }
  const next = nextEvent(career)
  return { ...base, tag: `Woche ${career.week}`, text: `${career.athlete.first} ${career.athlete.last} ${career.tier === 'junior' ? 'bei den' : 'im'} ${TIER_NAME[career.tier]}.${next ? ` Nächster Start: ${next.name}.` : ''}`, facts: [['Klasse', TIER_NAME[career.tier]], ['Woche', `${career.week}/${SEASON_WEEKS}`], ['Form', Math.round(career.form)]], actions: [{ label: 'Fortsetzen', on: open('career') }] }
}
function worldCupMode({ series, year }: Save): GalleryItem {
  const base = { id: 'worldcup', art: 'worldcup', name: 'Weltcup', text: 'Eine ganze Saison von Ruka bis Trondheim, mit Gelbem Trikot, Skifliegen am Kulm und Nationenwertung.' }
  if (!series) return { ...base, facts: [['Saison', `${year}/${String(year + 1).slice(2)}`], ['Orte', VENUES.filter((v) => v.real).length], ['Wertung', '100 Punkte']], actions: [{ label: 'Saison beginnen', on: open('series', 'series') }] }
  const me = tableOf(series.points).find((t) => t.id === series.athleteId)
  return { ...base, tag: running(series) ? eventOf(series) : 'beendet', facts: [['Bewerb', running(series) ? eventOf(series) : 'alle'], ['Rang', me ? `${me.rank}.` : 'offen'], ['Punkte', me?.points ?? 0]], actions: [{ label: running(series) ? 'Fortsetzen' : 'Endstand', on: open('series', 'series') }] }
}
const at = (choice: Parameters<typeof preset>[0], tab: string) => () => { preset({ cup: 'world', weather: 'auto', ...choice }); game().go('quick', tab) }
const SINGLE: GalleryItem[] = [
  { id: 'single', art: 'single', name: 'Einzel', text: 'Springen und Laufen an einem Tag: Gundersen, Compact, Massenstart und mehr.', facts: [['Formate', 6], ['Starter', 'bis 40'], ['Dauer', 'ab 6 min']], actions: [{ label: 'Format wählen', on: open('comps', 'single') }] },
  { id: 'team', art: 'team', name: 'Team', text: 'Vier springen, vier laufen. Dazu Teamsprint zu zweit und Mixed mit zwei Frauen und zwei Männern.', facts: [['Formate', 3], ['Starter', '2 oder 4'], ['Wertung', 'gemeinsam']], actions: [{ label: 'Format wählen', on: open('comps', 'team') }] },
  { id: 'jumping', art: 'jump', name: 'Skispringen', text: 'Nur die Schanze. Zwei Durchgänge, die besten 30 springen noch einmal.', facts: [['Schanzen', 'HS 98 bis 156'], ['Durchgänge', 2], ['Noten', '5 Richter']], actions: [{ label: 'Schanze wählen', on: at({ format: 'jumping', venue: 'oberstdorf', hill: 0 }, 'place') }] },
  { id: 'flying', art: 'fly', name: 'Skifliegen', gold: true, text: 'Der Kulm in Bad Mitterndorf. Über 200 Meter weit, sieben Sekunden in der Luft.', facts: [['Ort', 'Kulm'], ['Schanze', 'HS 235'], ['Durchgänge', 2]], actions: [{ label: 'Zum Kulm', on: at({ format: 'jumping', venue: 'kulm', hill: 0 }, 'event') }, { label: 'Mit Langlauf', on: at({ format: 'compact', venue: 'kulm', hill: 0 }, 'event') }] },
  { id: 'skiing', art: 'xc', name: 'Langlauf', text: 'Nur die Loipe. Alle starten gemeinsam, wer zuerst im Ziel ist, gewinnt.', facts: [['Männer', '10 km'], ['Frauen', '5 km'], ['Start', 'gemeinsam']], actions: [{ label: 'Loipe wählen', on: at({ format: 'skiing', venue: 'ramsau', hill: 0 }, 'place') }] },
  { id: 'champ', art: 'champ', name: 'Titelkämpfe', gold: true, text: 'Weltmeisterschaft mit fünf Bewerben an einem Ort, oder das Seefeld-Triple mit einem Gesamtsieg nach drei Tagen.', facts: [['WM', '5 Bewerbe'], ['Seefeld', '3 Tage']], actions: [{ label: 'Titelkampf wählen', on: open('comps', 'series') }] },
]
function ownMode({ cup }: Save): GalleryItem {
  const base = { id: 'own', art: 'own', name: 'Eigene Wettbewerbe', short: 'Eigenes Turnier', text: 'Stell ein Turnier aus Orten, Schanzen und Formaten zusammen, bis zu zwölf Bewerbe lang.', facts: [['Orte', VENUES.length], ['Formate', Object.keys(FORMATS).length], ['Bewerbe', 'bis 12']] as [string, string | number][] }
  const make = { label: 'Turnier zusammenstellen', on: open('comps', 'own') }
  return running(cup) ? { ...base, tag: eventOf(cup), actions: [{ label: `${cup.name} fortsetzen`, on: open('series', 'cup') }, make] } : { ...base, actions: [make] }
}
function practiceModes({ seen, scores }: Save): GalleryItem[] {
  const done = LESSONS.filter((lesson) => seen.includes(lessonMark(lesson.id))).length
  return [
    { id: 'training', art: 'training', name: 'Training', text: 'Sprünge und Streckenabschnitte wiederholen, mit Auswertung nach jedem Versuch.', facts: [['Übungen', `${done}/${LESSONS.length}`], ['Bestwerte', scores.length], ['Ort', 'frei wählbar']], actions: [{ label: 'Zum Training', on: open('training') }, { label: 'Steuerung üben', on: open('tutorial') }] },
    { id: 'ranks', art: 'final', name: 'Ranglisten', text: 'Eigene Bestwerte, Herausforderungen als Code für Freunde und Rennen mit anderen.', facts: [['Bestwerte', scores.length], ['Duelle', 'per Code']], actions: [{ label: 'Ranglisten öffnen', on: open('ranks') }] },
  ]
}
/** Everything that can be played. The tab keeps the chosen entry, so that "back" leads to the same place. */
export function Modes() {
  const save = useGame((s) => s.save), tab = useGame((s) => s.tab), items = [careerMode(save), worldCupMode(save), ...SINGLE, ownMode(save), ...practiceModes(save)]
  return <Gallery title="Spielen" strip="Spielart" items={items} value={tab || 'career'} pick={(id) => game().go('modes', id)} back={goUp} />
}
