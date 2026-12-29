import { FORMATS } from '../../data/rules.ts'
import { venueById } from '../../data/venues.ts'
import type { SeasonEvent } from '../../sim/season.ts'
import { artUrl, type Art } from '../backdrop/Backdrop.tsx'
import { FORMAT_STORY } from '../gallery/formats.ts'

export interface Station { venue: string; events: SeasonEvent[] }
/** Competitions that follow each other at one place form a station. */
export function stationsOf(events: SeasonEvent[]): Station[] {
  const out: Station[] = []
  for (const event of events) { const last = out.at(-1); if (last && last.venue === event.venue && last.events[0]!.cup === event.cup) last.events.push(event); else out.push({ venue: event.venue, events: [event] }) }
  return out
}
function Tile({ art, name, note, gold }: { art: Art; name: string; note: string; gold: boolean }) {
  return <li data-gold={gold || undefined}><img src={artUrl(art, 'small')} alt="" loading="lazy" decoding="async" /><b>{name}</b><small>{note}</small></li>
}
const flying = (event: SeasonEvent) => venueById(event.venue).hills[event.hill]?.tag === 'Flugschanze'
const noteOf = ({ events }: Station) => (events[0]!.cup === 'champ' ? 'Titelkämpfe' : events.length > 1 ? `${events.length} Bewerbe` : '1 Bewerb')

/** The places of a season in their order as slanted pictures, or the competitions when all of them are at one place. */
export function Stations({ events }: { events: SeasonEvent[] }) {
  const stations = stationsOf(events), place = venueById(events[0]!.venue)
  if (stations.length < 2) return <ol className="stations" aria-label="Bewerbe">{events.map((event, i) => <Tile key={i} art={FORMAT_STORY[event.format].art} name={FORMAT_STORY[event.format].name ?? FORMATS[event.format].name} note={`HS ${place.hills[event.hill]?.hs ?? place.hills[0]!.hs}`} gold={false} />)}</ol>
  return <ol className="stations" aria-label="Stationen">{stations.map((station, i) => <Tile key={i} art={`place:${station.venue}`} name={venueById(station.venue).place} note={noteOf(station)} gold={station.events[0]!.cup === 'champ' || station.events.some(flying)} />)}</ol>
}
