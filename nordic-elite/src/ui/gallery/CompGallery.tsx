import { FORMATS, type FormatId } from '../../data/rules.ts'
import { venueById } from '../../data/venues.ts'
import type { Series } from '../../sim/season.ts'
import { game, useGame } from '../../state/store.ts'
import { goUp } from '../backTo.ts'
import { preset } from '../Quick.tsx'
import { distanceText, type Raced } from '../select/FormatCards.tsx'
import { FORMAT_STORY } from './formats.ts'
import { Gallery, type GalleryItem } from './Gallery.tsx'

type Preset = Parameters<typeof preset>[0]
export type CompTab = 'single' | 'team' | 'special'
export const COMP_TABS: [CompTab, string][] = [['single', 'Einzel'], ['team', 'Team'], ['special', 'Weitere']]
const FORMATS_OF: Record<CompTab, FormatId[]> = { single: ['gundersen', 'compact', 'mass', 'gundersen2', 'prolog', 'elimination'], team: ['team', 'teamsprint', 'mixed'], special: ['jumping', 'skiing'] }

const setUp = (choice: Preset, step = 'place') => () => { preset({ cup: 'world', ...choice }); game().go('quick', step) }
function jumpsText(id: FormatId): string { const { jumps, team } = FORMATS[id]; return !jumps ? 'keiner' : team > 1 ? `${team} je Team` : jumps > 1 ? `${jumps} Durchgänge` : '1 Sprung' }
function formatItem(id: FormatId, raced: Raced): GalleryItem {
  const story = FORMAT_STORY[id], format = FORMATS[id], raceText = format.races[raced.gender].length ? distanceText(format, raced) : 'keiner'
  return { id, art: story.art, name: story.name ?? format.name, text: story.text, facts: [['Springen', jumpsText(id)], ['Langlauf', raceText], ['Regel', story.how]], actions: [{ label: 'Ort wählen', on: setUp({ format: id }) }] }
}
/** The next stop of the running season as a single event of its own. */
function worldCupItem(series: Series | null): GalleryItem {
  const stop = series?.events[series.index] ?? { venue: 'ruka', hill: 0, format: 'compact' as const }, venue = venueById(stop.venue)
  return { id: 'worldcup', art: 'worldcup', name: 'Weltcup-Wettbewerb', short: 'Weltcup', text: series ? 'Die nächste Station deiner Saison, als Probe ohne Punkte oder mit der ganzen Serie.' : 'Eine Station des Weltcups, einzeln oder als ganze Saison mit Gelbem Trikot.',
    facts: [['Station', venue.place], ['Format', FORMATS[stop.format].short], ['Schanze', `HS ${venue.hills[stop.hill]?.hs ?? venue.hills[0]!.hs}`]],
    actions: [{ label: 'Diese Station', on: setUp({ venue: stop.venue, hill: stop.hill, format: stop.format }, 'event') }, { label: 'Ganze Saison', on: () => game().go('series', 'series') }] }
}
const EXTRAS: GalleryItem[] = [
  { id: 'flying', art: 'fly', name: 'Skifliegen', gold: true, text: 'Zwei Flüge vom Kulm, der größten Schanze im Spiel. Wind und Mut entscheiden.', facts: [['Ort', 'Kulm'], ['Schanze', 'HS 235'], ['Springen', '2 Durchgänge']], actions: [{ label: 'Zum Kulm', on: setUp({ format: 'jumping', venue: 'kulm', hill: 0 }, 'event') }] },
  { id: 'junior', art: 'junior', name: 'Juniorenrennen', short: 'Junioren', text: 'Der Nachwuchs auf der Normalschanze. Kürzere Flüge, enge Abstände.', facts: [['Alter', 'bis 20'], ['Schanze', `HS ${venueById('oberwaldau').hills[0]!.hs}`], ['Format', 'Gundersen']], actions: [{ label: 'Weiter', on: setUp({ format: 'gundersen', cup: 'junior', venue: 'oberwaldau', hill: 0 }, 'event') }] },
  { id: 'nation', art: 'sprint', name: 'Nationale Meisterschaft', short: 'Landesmeister', text: 'Nur Starter aus dem eigenen Land. Wer ist die Nummer eins zu Hause?', facts: [['Feld', 'eine Nation'], ['Format', 'Gundersen']], actions: [{ label: 'Ort wählen', on: setUp({ format: 'gundersen', cup: 'nation' }) }] },
]
function itemsOf(tab: CompTab, raced: Raced, series: Series | null): GalleryItem[] {
  const formats = FORMATS_OF[tab].map((id) => formatItem(id, raced))
  if (tab === 'single') return [formats[0]!, worldCupItem(series), ...formats.slice(1)]
  return tab === 'special' ? [formats[0]!, EXTRAS[0]!, formats[1]!, ...EXTRAS.slice(1)] : formats
}
/** One competition outside the career: a picture and the rule for every format. */
export function CompGallery({ tab, value }: { tab: CompTab; value: string }) {
  const length = useGame((s) => s.save.settings.length), gender = useGame((s) => s.save.quick.gender), series = useGame((s) => s.save.series), items = itemsOf(tab, { gender, length, venue: venueById('seefeld') }, series)
  const head = <div className="chips" role="group" aria-label="Art">{COMP_TABS.map(([id, name]) => <button type="button" key={id} className={id === tab ? 'on' : ''} aria-pressed={id === tab} onClick={() => game().go('comps', id)}>{name}</button>)}</div>
  return <Gallery title="Wettbewerbe" strip="Format" head={head} items={items} value={value || items[0]!.id} pick={(id) => game().go('comps', `${tab}:${id}`)} back={goUp} />
}
