import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App.tsx'
import './ui/ui.css'
import './ui/shell.css'
import './ui/athletes/athletes.css'
import './ui/event/event.css'
import './ui/series/series.css'
import './ui/hud.css'
import './ui/select/select.css'
import './ui/training/training.css'

/** Developer views stay available with ?lab=athlete|world|play|race|sky and are loaded on demand. */
const LABS: Record<string, React.LazyExoticComponent<() => React.ReactNode>> = {
  athlete: lazy(() => import('./render/AthleteLab.tsx').then((m) => ({ default: m.AthleteLab }))), world: lazy(() => import('./render/WorldLab.tsx').then((m) => ({ default: m.WorldLab }))),
  play: lazy(() => import('./render/PlayLab.tsx').then((m) => ({ default: m.PlayLab }))), race: lazy(() => import('./render/RaceLab.tsx').then((m) => ({ default: m.RaceLab }))), sky: lazy(() => import('./render/SkyLab.tsx').then((m) => ({ default: m.SkyLab }))),
}
const Lab = LABS[new URLSearchParams(location.search).get('lab') ?? '']
createRoot(document.getElementById('root')!).render(Lab ? <Suspense><Lab /></Suspense> : <App />)
if (new URLSearchParams(location.search).has('test')) void Promise.all([import('./game/director.ts'), import('./state/store.ts'), import('./game/flow.ts'), import('./input/input.ts'), import('./game/quick.ts')]).then(([d, g, f, i, q]) => { (window as unknown as { __ne: unknown }).__ne = { director: d.director, game: g.game, flow: f, input: i, quick: q.startQuick } })
