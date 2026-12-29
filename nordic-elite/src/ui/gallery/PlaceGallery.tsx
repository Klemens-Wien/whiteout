import { useState, type ReactNode } from 'react'
import { VENUES, venueById, type Venue } from '../../data/venues.ts'
import { fmtNum } from '../../sim/trial.ts'
import { game } from '../../state/store.ts'
import { SizeFilters, matches, type SizeFilter } from '../select/PlacePicker.tsx'
import { loopOf } from '../VenueSketch.tsx'
import { Gallery, type GalleryAction, type GalleryItem } from './Gallery.tsx'

const kilometres = (metres: number) => `${fmtNum(metres / 1000, 2).replace(/,?0+$/, '')} km`
function facts(venue: Venue): [string, ReactNode][] {
  const loop = loopOf(venue), hill = venue.hills[0]!, record = game().save.hillRecords[`${venue.id}:0`]
  return [[hill.tag, `HS ${hill.hs}`], ['Runde', kilometres(loop.length)], ['Seehöhe', `${venue.altitude} m`], ...(record ? [['Rekord im Spiel', `${fmtNum(record.distance)} m`] as [string, string]] : [])]
}
export const isFlyingHill = (venue: Venue) => venue.hills[0]!.tag === 'Flugschanze'
const itemOf = (venue: Venue, actions: GalleryAction[], extra?: ReactNode): GalleryItem => ({ extra,
  id: venue.id, art: `place:${venue.id}`, name: venue.place, short: venue.place.split('/')[0], gold: isFlyingHill(venue), tag: venue.real ? undefined : 'erfunden', text: venue.blurb, facts: facts(venue), actions,
})
interface Props { title: string; value: string; pick: (venue: Venue) => void; back: () => void; actions: (venue: Venue) => GalleryAction[]; extra?: ReactNode }
/** Venues as full pictures. The filter keeps the chosen place in view when it still fits. */
export function PlaceGallery({ title, value, pick, back, actions, extra }: Props) {
  const [filter, setFilter] = useState<SizeFilter>('all'), venues = VENUES.filter((v) => matches(v, filter))
  const filterBy = (next: SizeFilter) => { setFilter(next); if (!matches(venueById(value), next)) pick(VENUES.find((v) => matches(v, next))!) }
  return <Gallery title={title} strip="Austragungsort" head={<SizeFilters value={filter} set={filterBy} />} items={venues.map((v) => itemOf(v, actions(v), extra))} value={value} pick={(id) => pick(venueById(id))} back={back} />
}
