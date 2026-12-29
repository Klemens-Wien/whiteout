import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { emit } from '../../game/events.ts'
import { artUrl, useBackdrop, type Art } from '../backdrop/Backdrop.tsx'
import { Btn, Facts, IconBtn } from '../kit.tsx'

export interface GalleryAction { label: string; on: () => void; id?: string }
export interface GalleryItem {
  id: string; art: Art; name: string; text: string
  /** Shorter name for the tile. */
  short?: string
  facts?: [string, ReactNode][]
  /** Gold frame, reserved for ski flying and titles. */
  gold?: boolean
  /** Short note on the tile, for example a running season. */
  tag?: string
  actions: GalleryAction[]
  /** A further choice beside the buttons. */
  extra?: ReactNode
}
interface Props { title: string; items: GalleryItem[]; value: string; pick: (id: string) => void; back: () => void; head?: ReactNode; strip: string }

/** Full picture of the chosen entry with its story, and a strip of slanted tiles to change it. */
export function Gallery({ title, items, value, pick, back, head, strip }: Props) {
  const at = Math.max(0, items.findIndex((item) => item.id === value)), item = items[at]!
  useBackdrop(item.art, 'open')
  const step = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!by) return
    e.preventDefault(); emit('click'); pick(items[(at + by + items.length) % items.length]!.id)
  }
  return <main className="page gallery" data-gold={item.gold || undefined}>
    <header className="head"><IconBtn i="back" label="Zurück" on={back} /><h1>{title}</h1>{head}</header>
    <section className="gstory" key={item.id} aria-live="polite">
      <h2>{item.name}</h2><p>{item.text}</p>{item.facts && <Facts list={item.facts} />}
      <div className="row wraprow">{item.extra}{item.actions.map((action, i) => <Btn key={action.label} id={action.id} pri={i === 0} on={action.on}>{action.label}</Btn>)}</div>
    </section>
    <TileStrip items={items} at={at} label={strip} pick={pick} step={step} />
  </main>
}

function TileStrip({ items, at, label, pick, step }: { items: GalleryItem[]; at: number; label: string; pick: (id: string) => void; step: (e: KeyboardEvent) => void }) {
  const row = useRef<HTMLDivElement>(null), first = useRef(true)
  useEffect(() => {
    const strip = row.current, tile = strip?.children[at] as HTMLElement | undefined; if (!strip || !tile) return
    strip.scrollTo({ left: tile.offsetLeft - strip.clientWidth / 2 + tile.offsetWidth / 2, behavior: first.current ? 'auto' : 'smooth' }); first.current = false
    if (strip.contains(document.activeElement)) tile.focus({ preventScroll: true })
  }, [at, items.length])
  return <div className="tiles" ref={row} role="group" aria-label={label} onKeyDown={step}>{items.map((item, i) => <Tile key={item.id} item={item} on={i === at} press={() => (i === at ? item.actions[0]!.on() : pick(item.id))} />)}</div>
}
/** A second press on the chosen tile opens it. */
export function Tile({ item, on, press }: { item: Pick<GalleryItem, 'art' | 'name' | 'gold' | 'tag' | 'id' | 'short'>; on: boolean; press: () => void }) {
  return <button type="button" className={`tile${on ? ' on' : ''}`} data-tile={item.id} data-gold={item.gold || undefined} aria-pressed={on} onClick={() => { emit('click'); press() }}>
    <img src={artUrl(item.art, 'small')} alt="" loading="lazy" decoding="async" /><b>{item.short ?? item.name}</b>{item.tag && <small>{item.tag}</small>}
  </button>
}
