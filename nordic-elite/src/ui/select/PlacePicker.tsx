import { useEffect, useRef, useState } from 'react'
import { VENUES, type Venue } from '../../data/venues.ts'
import { emit } from '../../game/events.ts'
import { Flag } from '../kit.tsx'

export const placeArt = (id: string) => `${import.meta.env.BASE_URL}assets/places/${id}.webp`
export type SizeFilter = 'all' | 'Flugschanze' | 'Großschanze' | 'Normalschanze'
const FILTERS: [SizeFilter, string][] = [['all', 'Alle Orte'], ['Flugschanze', 'Skifliegen'], ['Großschanze', 'Großschanze'], ['Normalschanze', 'Normalschanze']]
export const matches = (venue: Venue, filter: SizeFilter) => filter === 'all' || venue.hills.some((h) => h.tag === filter)
const isFlying = (venue: Venue) => venue.hills[0]!.tag === 'Flugschanze'

export const SizeFilters = ({ value, set }: { value: SizeFilter; set: (filter: SizeFilter) => void }) => <div className="chips" role="group" aria-label="Schanzengröße">
  {FILTERS.map(([id, name]) => <button type="button" key={id} className={id === value ? 'on' : ''} aria-pressed={id === value} onClick={() => { emit('click'); set(id) }}>{name}</button>)}
</div>

/** Picture from the game, flag, place and hill size. */
export function PlaceCard({ venue, on, chosen, note }: { venue: Venue; on: () => void; chosen?: boolean; note?: string }) {
  const hill = venue.hills[0]!
  return <button type="button" className={`place${chosen ? ' on' : ''}`} aria-pressed={chosen} data-place={venue.id} onClick={() => { emit('click'); on() }}>
    <img src={placeArt(venue.id)} alt="" loading="lazy" decoding="async" />
    <span className="pbadge" data-fly={isFlying(venue) || undefined}>HS {hill.hs}</span>
    <span className="pname"><Flag n={venue.nation} /><span><b>{venue.place}</b><small>{note ?? (venue.real ? hill.tag : `${hill.tag}, erfunden`)}</small></span></span>
  </button>
}

/** Strip of places. The chosen one is always in view. */
export function PlacePicker({ value, pick }: { value: string; pick: (venue: Venue) => void }) {
  const [filter, setFilter] = useState<SizeFilter>('all'), strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = strip.current, card = row?.querySelector<HTMLElement>('.on')
    if (row && card) row.scrollLeft = card.offsetLeft - row.clientWidth / 2 + card.offsetWidth / 2
  }, [value, filter])
  return <div className="stack picker"><SizeFilters value={filter} set={setFilter} />
    <div className="places" ref={strip} role="group" aria-label="Austragungsort">{VENUES.filter((v) => matches(v, filter)).map((v) => <PlaceCard key={v.id} venue={v} chosen={v.id === value} on={() => pick(v)} />)}</div>
  </div>
}
