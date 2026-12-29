import { VENUES, venueById } from '../data/venues.ts'
import { useGame } from '../state/store.ts'
import { useBackdrop } from './backdrop/Backdrop.tsx'
import { Flag } from './kit.tsx'

/** Waiting for a venue: its picture, what comes next and how far the loading is. */
export function Loading({ load }: { load: { f: number; text: string; venue?: string } }) {
  const session = useGame((s) => s.session), venue = venueById(load.venue ?? VENUES[0]!.id), next = session?.comp?.current
  useBackdrop(`place:${venue.id}`, 'open')
  return <div className="load" role="status"><p className="row"><Flag n={venue.nation} /><span>{session?.comp?.spec.name ?? venue.name}</span></p>
    <h1>{load.text.split(',')[0]}</h1>{next && <p>{next.label}</p>}<i style={{ '--w': `${Math.round(load.f * 100)}%` } as never} /></div>
}
