import { useEffect, useRef, useState, type CSSProperties } from 'react'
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

/** Where the main person stands in a scene, as a share of its width. Upright phones show only a part of the picture round this place. */
const SUBJECT: Record<Art, number> = {
  career: 0.62, champ: 0.45, final: 0.6, fly: 0.38, gundersen: 0.46, jump: 0.63, junior: 0.52, mass: 0.4, mixed: 0.6, own: 0.45,
  prolog: 0.5, single: 0.47, sprint: 0.45, team: 0.5, teamsprint: 0.7, training: 0.57, worldcup: 0.42, xc: 0.42,
}
/** Share of a 16:9 picture that is visible on an upright phone. */
const CUT = 0.394
const uprightX = (art: Art) => `${Math.round(Math.min(1, Math.max(0, ((SUBJECT[art] ?? 0.5) - CUT / 2) / (1 - CUT))) * 100)}%`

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
  return <div className="walllayer" data-place={art.startsWith('place:') || undefined} style={{ backgroundImage: `url(${artUrl(art, 'small')})`, '--sx': uprightX(art) } as CSSProperties}><img src={artUrl(art, 'large')} alt="" decoding="async" data-ready={ready || undefined} onLoad={() => setReady(true)} /></div>
}
