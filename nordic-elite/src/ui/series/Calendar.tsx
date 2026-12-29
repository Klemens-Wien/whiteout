import { useEffect, useRef } from 'react'
import { FORMATS } from '../../data/rules.ts'
import { venueById } from '../../data/venues.ts'
import { CUP_NAME, type SeasonEvent, type Series } from '../../sim/season.ts'
import { artUrl } from '../backdrop/Backdrop.tsx'

function Outcome({ event, next }: { event: SeasonEvent; next: boolean }) {
  if (!event.done) return <span className="out">{next ? 'Als Nächstes' : ''}</span>
  return <span className="out">{event.winner}{event.myRank ? <small>Du: {event.myRank}.</small> : null}</span>
}
const hillOf = (event: SeasonEvent) => { const { hills } = venueById(event.venue); return hills[Math.min(event.hill, hills.length - 1)]! }

export interface CalendarLine { event: SeasonEvent; no: number | string; note: string; next: boolean; /** Not open to the own athlete. */ closed?: boolean }
function EventRow({ event, no, note, next, closed }: CalendarLine) {
  const gold = hillOf(event).tag === 'Flugschanze' || event.cup === 'champ'
  return <li className={next ? 'now' : event.done || closed ? 'past' : ''} data-gold={gold || undefined}>
    <span className="calart"><img src={artUrl(`place:${event.venue}`, 'small')} alt="" loading="lazy" decoding="async" /><b className="num">{no}</b></span>
    <span className="nm"><b>{event.name}</b><small>{note}</small></span><Outcome event={event} next={next} /></li>
}
/** Competitions as rows with the picture of the place; the next one stands in view. */
export function EventList({ lines }: { lines: CalendarLine[] }) {
  const list = useRef<HTMLOListElement>(null), at = lines.findIndex((line) => line.next)
  useEffect(() => { list.current?.querySelector('.now')?.scrollIntoView({ block: 'center' }) }, [at])
  return <ol className="cal" ref={list}>{lines.map((line) => <EventRow key={`${line.event.id}${line.no}${line.event.name}`} {...line} />)}</ol>
}
export function Calendar({ series }: { series: Series }) {
  const note = (event: SeasonEvent) => {
    const { name, hs } = hillOf(event), size = name.includes('HS') ? '' : `, HS ${hs}`, cup = CUP_NAME[event.cup], other = series.kind === 'world' && event.cup !== 'world' && !event.name.includes(cup)
    return `${FORMATS[event.format].name}, ${name}${size}${other ? `, ${cup}` : ''}`
  }
  return <EventList lines={series.events.map((event, at) => ({ event, no: at + 1, note: note(event), next: at === series.index }))} />
}
