import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { director } from '../../game/director.ts'

/** Name of a picture taken in the game: a scene ("career") or a venue ("place:kulm"). */
export type Art = string
/** How much of the picture stays clear: `open` around a title, `read` behind a page of text. */
export type Veil = 'open' | 'read'
interface Wall { art: Art | null; veil: Veil }

const FOLDER: Record<string, string> = { scene: 'scenes', place: 'places' }
export function artUrl(art: Art, size: 'large' | 'small'): string {
  const [kind, id] = art.includes(':') ? art.split(':') : ['scene', art]
  return `${import.meta.env.BASE_URL}assets/${FOLDER[kind!]}/${id}${size === 'large' ? '_l' : ''}.webp`
}
const useWall = create<Wall>()(() => ({ art: null, veil: 'open' }))
/** Puts a picture behind the page. `null` shows the running 3D scene, `undefined` leaves the choice to another part of the page. */
export function useBackdrop(art: Art | null | undefined, veil: Veil = 'open') {
  useEffect(() => { if (art !== undefined) useWall.setState({ art, veil }) }, [art, veil])
}

const FADE = 460
interface Layer { art: Art; key: number }

/** Two pictures at most: the new one fades in over the old one. The 3D scene rests while it is fully hidden. */
export function Backdrop({ playing }: { playing: boolean }) {
  const { art, veil } = useWall(), shown = playing ? null : art, [layers, setLayers] = useState<Layer[]>([]), count = useRef(0)
  useEffect(() => {
    director.covered = false
    if (!shown) { const t = setTimeout(() => setLayers([]), FADE); return () => clearTimeout(t) }
    setLayers((old) => (old.at(-1)?.art === shown ? old : [...old.slice(-1), { art: shown, key: ++count.current }]))
    const t = setTimeout(() => { director.covered = true; setLayers((old) => old.slice(-1)) }, FADE + 60)
    return () => clearTimeout(t)
  }, [shown])
  useEffect(() => () => { director.covered = false }, [])
  return <div className="wall" data-on={!!shown || undefined} data-veil={veil} aria-hidden="true">
    {layers.map((layer) => <WallLayer key={layer.key} art={layer.art} />)}
    {shown && <i className="veil" />}
  </div>
}
/** The small picture is on the device already and fills the frame until the large one has arrived. */
function WallLayer({ art }: { art: Art }) {
  const [ready, setReady] = useState(false)
  return <div className="walllayer" data-place={art.startsWith('place:') || undefined} style={{ backgroundImage: `url(${artUrl(art, 'small')})` }}><img src={artUrl(art, 'large')} alt="" decoding="async" data-ready={ready || undefined} onLoad={() => setReady(true)} /></div>
}
